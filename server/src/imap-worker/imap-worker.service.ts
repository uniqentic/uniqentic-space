import {
  Injectable,
  OnModuleDestroy,
  OnApplicationBootstrap,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { ImapFlow, FetchMessageObject } from 'imapflow';
import { Worker, Queue } from 'bullmq';
import * as crypto from 'crypto';
import { simpleParser } from 'mailparser';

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
export class ImapWorkerService implements OnModuleDestroy, OnApplicationBootstrap {
  private readonly logger = new Logger(ImapWorkerService.name);
  private readonly connections = new Map<string, ActiveConnection>();
  private syncQueue: Queue;
  private syncWorker: Worker;

  constructor(private readonly prisma: PrismaService) {
    const redisConnection = {
      host: process.env.REDIS_HOST ?? 'localhost',
      port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
      password: process.env.REDIS_PASSWORD,
    };

    this.syncQueue = new Queue('imap-sync', { connection: redisConnection });

    this.syncWorker = new Worker(
      'imap-sync',
      async (job) => {
        const { mailboxId } = job.data;
        this.logger.log(`Processing sync job for mailbox ${mailboxId}`);
        await this.startSync(mailboxId);
      },
      {
        connection: redisConnection,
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
   * On server startup, scan for existing mailboxes that need syncing
   * and enqueue sync jobs for them.
   */
  async onApplicationBootstrap() {
    this.logger.log('Scanning for mailboxes that need syncing...');
    const mailboxes = await this.prisma.mailbox.findMany({
      where: {
        status: { in: ['SYNCING', 'SYNCED'] },
      },
      select: { id: true, email: true, status: true },
    });

    if (mailboxes.length === 0) {
      this.logger.log('No mailboxes found needing sync');
      return;
    }

    this.logger.log(`Found ${mailboxes.length} mailboxes to sync`);
    for (const mailbox of mailboxes) {
      await this.enqueueSync(mailbox.id);
    }
  }

  /**
   * Enqueue a sync job for a mailbox. This is the public API
   * that other modules can call to trigger IMAP sync.
   */
  async enqueueSync(mailboxId: string): Promise<void> {
    await this.syncQueue.add('sync', { mailboxId }, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
    });
    this.logger.log(`Enqueued sync job for mailbox ${mailboxId}`);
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
    });

    // Always register an error handler immediately to prevent unhandled
    // 'error' events from crashing the process (Node.js throws on unhandled
    // EventEmitter errors).
    client.on('error', (err: Error) => {
      this.logger.error(`IMAP error for ${mailbox.email}: ${err.message}`);
      this.handleReconnection(mailboxId);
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

      // Set up close handler (error handler already registered before connect)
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

    // Logout from IMAP — only if the client is still connected
    try {
      if (conn.client && (conn.client as any).connected) {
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
   * After setup, performs an initial fetch of all messages.
   */
  private async startIdlingOrPolling(conn: ActiveConnection): Promise<void> {
    let shouldPoll = false;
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
          shouldPoll = true;
        }
      } finally {
        lock.release();
      }
    } catch (err: any) {
      this.logger.warn(
        `Could not start IDLE for mailbox ${conn.mailboxId}: ${err.message}. Falling back to polling.`,
      );
      shouldPoll = true;
    }

    // Initial fetch of existing messages (must be done outside the lock
    // since fetchNewMessages also acquires a mailbox lock)
    await this.fetchNewMessages(conn);

    // Start polling if needed (after initial fetch)
    if (shouldPoll) {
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
   * Uses mailparser to properly parse MIME structure, extract
   * HTML/text body, detect attachments, and thread by references.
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

      // Parse the raw RFC822 source with mailparser
      let htmlBody = '';
      let textBody = '';
      let hasAttachments = false;
      let inReplyTo: string | null = null;
      let references: string | null = null;

      const source = msg.source?.toString('utf-8') ?? '';
      if (source) {
        try {
          const parsed = await simpleParser(source, {
            keepCidLinks: true,
          });

          htmlBody = parsed.html || '';
          textBody = parsed.text || '';
          hasAttachments = !!(parsed.attachments && parsed.attachments.length > 0);
          inReplyTo = parsed.inReplyTo || null;
          references = parsed.references || null;
        } catch (parseErr: any) {
          this.logger.warn(
            `Failed to parse MIME for UID ${msg.uid}: ${parseErr.message}. Falling back to raw source.`,
          );
          // Fallback: use raw source as text body
          textBody = source;
        }
      }

      // Use HTML body if available; otherwise convert plain text to HTML
      // so that line breaks render properly in the browser.
      let displayBody = '';
      if (htmlBody) {
        // Only convert \n to <br> in HTML if the body lacks block-level tags
        // (some emails have HTML with raw text and no <br>/<p> tags)
        const hasBlockTags = /<(br|p|div|li|h[1-6]|blockquote|tr)\b/i.test(htmlBody);
        if (hasBlockTags) {
          displayBody = htmlBody;
        } else {
          displayBody = htmlBody.replace(/\r\n/g, '<br>').replace(/\n/g, '<br>');
        }
      } else if (textBody) {
        displayBody = textBody
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\r\n/g, '<br>')
          .replace(/\n/g, '<br>');
      }
      const snippet = textBody
        ? textBody.replace(/\s+/g, ' ').trim().substring(0, 300)
        : (htmlBody ? htmlBody.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 300) : '');
      const bodyRef = this.storeBody(displayBody);

      // Parse recipients from envelope
      const toRecipients = envelope.to
        ? JSON.stringify(envelope.to.map((a) => ({ name: a.name, address: a.address })))
        : '[]';
      const ccRecipients = envelope.cc
        ? JSON.stringify(envelope.cc.map((a) => ({ name: a.name, address: a.address })))
        : null;

      // Threading: use In-Reply-To or References to find the parent thread.
      // If the message references another message, use that message's threadId.
      // Otherwise, use the messageId as the thread root.
      let threadId = (envelope.messageId ?? crypto.randomUUID()).replace(/[<>]/g, '');

      if (inReplyTo || references) {
        // Try to find an existing message that this is a reply to
        const refIds: string[] = [];
        if (inReplyTo) {
          // In-Reply-To may contain angle brackets — strip them
          refIds.push(inReplyTo.replace(/[<>]/g, ''));
        }
        if (references) {
          // References is a space-separated list of message-ids
          const refs = references.split(/\s+/).map((r) => r.replace(/[<>]/g, '')).filter(Boolean);
          refIds.push(...refs);
        }

        // Look up any existing message by msgid
        if (refIds.length > 0) {
          const parentMessage = await this.prisma.message.findFirst({
            where: {
              mailboxId,
              msgid: { in: refIds },
            },
            select: { threadId: true },
          });
          if (parentMessage && parentMessage.threadId) {
            threadId = parentMessage.threadId;
          }
        }
      }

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
          hasAttachments,
          isRead: msg.flags?.has('\\Seen') ?? false,
          uid: msg.uid,
          msgid: (envelope.messageId ?? null)?.replace(/[<>]/g, '') ?? null,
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
          if ((conn.client as any).connected) {
            await conn.client.logout();
          }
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
    // The StreamGateway subscribes to these events
    if (typeof globalThis.__wsEmit === 'function') {
      globalThis.__wsEmit('message.received', { mailboxId, messageId });
    }
  }

  // ── Credential encryption helpers ────────────────────────────────

  private decryptCredential(encryptedRef: string): string {
    const algorithm = 'aes-256-gcm';
    const key = Buffer.from(
      process.env.CREDENTIAL_ENCRYPTION_KEY ?? '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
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
      process.env.CREDENTIAL_ENCRYPTION_KEY ?? '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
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
