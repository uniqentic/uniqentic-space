import {
  Injectable,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { ImapFlow, FetchMessageObject } from 'imapflow';
import { Worker, Queue } from 'bullmq';
import * as crypto from 'crypto';

interface ActiveConnection {
  client: ImapFlow;
  mailboxId: string;
  idling: boolean;
  polling: boolean;
  pollingTimer: NodeJS.Timeout | null;
  reconnectAttempts: number;
  reconnectTimer: NodeJS.Timeout | null;
}

const POLL_INTERVAL_MS = 30_000;
const MAX_RECONNECT_ATTEMPTS = 10;
const BASE_RECONNECT_DELAY_MS = 1000;

@Injectable()
export class ImapWorkerService implements OnModuleDestroy {
  private readonly logger = new Logger(ImapWorkerService.name);
  private readonly connections = new Map<string, ActiveConnection>();
  private syncQueue: Queue;
  private syncWorker: Worker;

  constructor(private readonly prisma: PrismaService) {
    this.syncQueue = new Queue('imap-sync', {
      connection: {
        host: process.env.REDIS_HOST ?? 'localhost',
        port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
      },
    });

    this.syncWorker = new Worker(
      'imap-sync',
      async (job) => {
        const { mailboxId } = job.data;
        this.logger.log(`Processing sync job for mailbox ${mailboxId}`);
        await this.startSync(mailboxId);
      },
      {
        connection: {
          host: process.env.REDIS_HOST ?? 'localhost',
          port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
        },
        concurrency: 5,
      },
    );

    this.syncWorker.on('failed', (job, err) => {
      this.logger.error(`Sync job ${job?.id} failed: ${err.message}`);
    });

    this.syncWorker.on('completed', (job) => {
      this.logger.log(`Sync job ${job?.id} completed`);
    });
  }

  async onModuleDestroy() {
    for (const [mailboxId, conn] of this.connections) {
      await this.stopSync(mailboxId);
    }
    await this.syncWorker.close();
    await this.syncQueue.close();
  }

  /**
   * Start syncing a mailbox by establishing a persistent IMAP connection.
   * If the server supports IDLE, it will use IDLE for real-time updates.
   * Otherwise, falls back to polling every 30 seconds.
   */
  async startSync(mailboxId: string): Promise<void> {
    // Stop any existing connection first
    if (this.connections.has(mailboxId)) {
      await this.stopSync(mailboxId);
    }

    const mailbox = await this.prisma.mailbox.findUnique({
      where: { id: mailboxId },
    });
    if (!mailbox) {
      this.logger.error(`Mailbox ${mailboxId} not found`);
      return;
    }

    // Update status to SYNCING
    await this.prisma.mailbox.update({
      where: { id: mailboxId },
      data: { status: 'SYNCING' },
    });

    const password = mailbox.credentialRef
      ? this.decryptCredential(mailbox.credentialRef)
      : '';

    const client = new ImapFlow({
      host: mailbox.imapHost,
      port: mailbox.imapPort,
      secure: mailbox.imapSecurity === 'SSL' || mailbox.imapSecurity === 'TLS',
      auth: {
        user: mailbox.email,
        pass: password,
      },
      logger: false as any,
      emitError: true,
    });

    const conn: ActiveConnection = {
      client,
      mailboxId,
      idling: false,
      polling: false,
      pollingTimer: null,
      reconnectAttempts: 0,
      reconnectTimer: null,
    };

    this.connections.set(mailboxId, conn);

    try {
      await client.connect();
      this.logger.log(`Connected to IMAP for mailbox ${mailbox.email}`);

      // Reset reconnect attempts on successful connection
      conn.reconnectAttempts = 0;

      // Set up event handlers
      client.on('error', (err: Error) => {
        this.logger.error(`IMAP error for ${mailbox.email}: ${err.message}`);
        this.handleReconnection(mailboxId);
      });

      client.on('close', () => {
        this.logger.warn(`IMAP connection closed for ${mailbox.email}`);
        this.handleReconnection(mailboxId);
      });

      // Select INBOX and start IDLE or polling
      await this.startIdlingOrPolling(conn);

      // Update status to SYNCED
      await this.prisma.mailbox.update({
        where: { id: mailboxId },
        data: { status: 'SYNCED', lastSyncedAt: new Date() },
      });
    } catch (err: any) {
      this.logger.error(`Failed to connect IMAP for ${mailbox.email}: ${err.message}`);
      await this.prisma.mailbox.update({
        where: { id: mailboxId },
        data: { status: 'ERROR' },
      });
      this.handleReconnection(mailboxId);
    }
  }

  /**
   * Stop syncing a mailbox and clean up the connection.
   */
  async stopSync(mailboxId: string): Promise<void> {
    const conn = this.connections.get(mailboxId);
    if (!conn) return;

    // Clear timers
    if (conn.pollingTimer) {
      clearInterval(conn.pollingTimer);
      conn.pollingTimer = null;
    }
    if (conn.reconnectTimer) {
      clearTimeout(conn.reconnectTimer);
      conn.reconnectTimer = null;
    }

    // Logout from IMAP
    try {
      if (conn.client) {
        await conn.client.logout();
      }
    } catch {
      // Ignore errors during logout
    }

    this.connections.delete(mailboxId);
    this.logger.log(`Stopped sync for mailbox ${mailboxId}`);
  }

  // ── Private methods ──────────────────────────────────────────────

  /**
   * Attempt IDLE first; if the server doesn't support it, fall back to polling.
   */
  private async startIdlingOrPolling(conn: ActiveConnection): Promise<void> {
    try {
      const lock = await conn.client.getMailboxLock('INBOX');

      try {
        // Check if IDLE is supported
        const capabilities = (conn.client as any).capabilities as Set<string>;
        if (capabilities?.has('IDLE')) {
          this.logger.log(`Using IDLE for mailbox ${conn.mailboxId}`);
          conn.idling = true;

          // Listen for new messages via IDLE
          conn.client.on('exists', (data: { path: string; count: number }) => {
            this.logger.log(
              `New message event on ${data.path} (count: ${data.count}) for mailbox ${conn.mailboxId}`,
            );
            this.fetchNewMessages(conn);
          });
        } else {
          this.logger.log(
            `IDLE not supported, falling back to polling for mailbox ${conn.mailboxId}`,
          );
          this.startPolling(conn);
        }
      } finally {
        lock.release();
      }
    } catch (err: any) {
      this.logger.warn(
        `Could not start IDLE for mailbox ${conn.mailboxId}: ${err.message}. Falling back to polling.`,
      );
      this.startPolling(conn);
    }
  }

  /**
   * Start a polling interval that checks for new messages every 30 seconds.
   */
  private startPolling(conn: ActiveConnection): void {
    conn.polling = true;
    conn.pollingTimer = setInterval(() => {
      this.fetchNewMessages(conn).catch((err) => {
        this.logger.error(
          `Polling error for mailbox ${conn.mailboxId}: ${err.message}`,
        );
      });
    }, POLL_INTERVAL_MS);
  }

  /**
   * Fetch new messages from the mailbox and store them in the database.
   */
  private async fetchNewMessages(conn: ActiveConnection): Promise<void> {
    try {
      const lock = await conn.client.getMailboxLock('INBOX');
      try {
        // Get the highest UID we have stored
        const lastMessage = await this.prisma.message.findFirst({
          where: { mailboxId: conn.mailboxId, folder: 'INBOX' },
          orderBy: { uid: 'desc' },
          select: { uid: true },
        });

        const searchCriteria = lastMessage?.uid
          ? { uid: `${lastMessage.uid + 1}:*` }
          : { all: true };

        // Fetch new messages
        const messageGenerator = conn.client.fetch(
          searchCriteria,
          {
            envelope: true,
            source: true,
            uid: true,
            flags: true,
          },
        );

        for await (const msg of messageGenerator) {
          await this.processMessage(conn.mailboxId, msg);
        }

        // Update lastSyncedAt
        await this.prisma.mailbox.update({
          where: { id: conn.mailboxId },
          data: { lastSyncedAt: new Date() },
        });
      } finally {
        lock.release();
      }
    } catch (err: any) {
      this.logger.error(
        `Failed to fetch messages for mailbox ${conn.mailboxId}: ${err.message}`,
      );
    }
  }

  /**
   * Parse and store a single IMAP message in the database.
   */
  private async processMessage(
    mailboxId: string,
    msg: FetchMessageObject,
  ): Promise<void> {
    try {
      const envelope = msg.envelope;
      if (!envelope) return;

      // Deduplicate by UID
      const existing = await this.prisma.message.findUnique({
        where: {
          mailboxId_uid: {
            mailboxId,
            uid: msg.uid,
          },
        },
      });
      if (existing) return;

      // Extract body content
      const source = msg.source?.toString('utf-8') ?? '';
      const snippet = source.substring(0, 500);
      const bodyRef = this.storeBody(source);

      // Parse recipients
      const toRecipients = envelope.to
        ? JSON.stringify(envelope.to.map((a) => ({ name: a.name, address: a.address })))
        : '[]';
      const ccRecipients = envelope.cc
        ? JSON.stringify(envelope.cc.map((a) => ({ name: a.name, address: a.address })))
        : null;

      // Determine thread ID from message references
      const threadId = envelope.messageId ?? crypto.randomUUID();

      const message = await this.prisma.message.create({
        data: {
          mailboxId,
          folder: 'INBOX',
          threadId,
          fromName: envelope.from?.[0]?.name ?? null,
          fromEmail: envelope.from?.[0]?.address ?? '',
          toRecipients,
          ccRecipients,
          subject: envelope.subject ?? '(no subject)',
          snippet,
          bodyRef,
          hasAttachments: false, // Would need to parse MIME structure
          isRead: msg.flags?.has('\\Seen') ?? false,
          uid: msg.uid,
          msgid: envelope.messageId ?? null,
          receivedAt: envelope.date ?? new Date(),
        },
      });

      this.logger.log(
        `Stored message ${message.id} (UID: ${msg.uid}) for mailbox ${mailboxId}`,
      );

      // Emit WebSocket event for real-time notification
      this.emitMessageReceived(mailboxId, message.id);
    } catch (err: any) {
      this.logger.error(
        `Failed to process message UID ${msg.uid} for mailbox ${mailboxId}: ${err.message}`,
      );
    }
  }

  /**
   * Handle reconnection with exponential backoff.
   */
  private handleReconnection(mailboxId: string): void {
    const conn = this.connections.get(mailboxId);
    if (!conn) return;

    // Clear any existing reconnect timer
    if (conn.reconnectTimer) {
      clearTimeout(conn.reconnectTimer);
    }

    // Clear polling timer
    if (conn.pollingTimer) {
      clearInterval(conn.pollingTimer);
      conn.pollingTimer = null;
    }

    conn.idling = false;
    conn.polling = false;

    if (conn.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      this.logger.error(
        `Max reconnect attempts reached for mailbox ${mailboxId}. Giving up.`,
      );
      this.prisma.mailbox.update({
        where: { id: mailboxId },
        data: { status: 'NEEDS_REAUTH' },
      });
      this.connections.delete(mailboxId);
      return;
    }

    const delay =
      BASE_RECONNECT_DELAY_MS * Math.pow(2, conn.reconnectAttempts);

    conn.reconnectAttempts++;

    this.logger.log(
      `Reconnecting mailbox ${mailboxId} in ${delay}ms (attempt ${conn.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`,
    );

    conn.reconnectTimer = setTimeout(async () => {
      try {
        // Clean up old client
        try {
          await conn.client.logout();
        } catch {
          // Ignore
        }

        await this.startSync(mailboxId);
      } catch (err: any) {
        this.logger.error(
          `Reconnection failed for mailbox ${mailboxId}: ${err.message}`,
        );
      }
    }, delay);
  }

  /**
   * Emit a WebSocket event for a new message.
   * This is a simplified in-process emit; the actual WebSocket gateway
   * listens for these and broadcasts to connected clients.
   */
  private emitMessageReceived(mailboxId: string, messageId: string): void {
    // Using the global event emitter pattern
    // The WebSocketGateway subscribes to these events
    if (typeof globalThis.__wsEmit === 'function') {
      globalThis.__wsEmit('message.received', { mailboxId, messageId });
    }
  }

  // ── Credential encryption helpers ────────────────────────────────

  private decryptCredential(encryptedRef: string): string {
    const algorithm = 'aes-256-gcm';
    const key = Buffer.from(
      process.env.CREDENTIAL_ENCRYPTION_KEY ?? '0123456789abcdef0123456789abcdef',
      'hex',
    );
    const [ivHex, authTagHex, ciphertext] = encryptedRef.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const decipher = crypto.createDecipheriv(algorithm, key, iv);
    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }

  private storeBody(body: string): string {
    const algorithm = 'aes-256-gcm';
    const key = Buffer.from(
      process.env.CREDENTIAL_ENCRYPTION_KEY ?? '0123456789abcdef0123456789abcdef',
      'hex',
    );
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(algorithm, key, iv);
    let encrypted = cipher.update(body, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');
    return `body:${iv.toString('hex')}:${authTag}:${encrypted}`;
  }
}
