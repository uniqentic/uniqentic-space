import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { Queue } from 'bullmq';
import * as crypto from 'crypto';

export interface SendMessageData {
  mailboxId: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  attachments?: Array<{
    filename: string;
    content: string; // base64
    contentType: string;
  }>;
}

@Injectable()
export class MessagesService {
  private emailQueue: Queue;

  constructor(private readonly prisma: PrismaService) {
    this.emailQueue = new Queue('email-send', {
      connection: {
        host: process.env.REDIS_HOST ?? 'localhost',
        port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
      },
    });
  }

  /**
   * Paginated message list for a mailbox folder.
   * Uses cursor-based pagination for efficient scrolling.
   */
  async findAll(
    mailboxId: string,
    folder: string = 'INBOX',
    cursor?: string,
    limit: number = 50,
  ) {
    const where: Prisma.MessageWhereInput = {
      mailboxId,
      folder,
    };

    if (cursor) {
      // Cursor is the receivedAt timestamp of the last message
      const cursorMessage = await this.prisma.message.findUnique({
        where: { id: cursor },
      });
      if (cursorMessage) {
        where.receivedAt = { lt: cursorMessage.receivedAt };
      }
    }

    const messages = await this.prisma.message.findMany({
      where,
      orderBy: { receivedAt: 'desc' },
      take: limit + 1, // Take one extra to determine if there's a next page
      select: {
        id: true,
        mailboxId: true,
        folder: true,
        threadId: true,
        fromName: true,
        fromEmail: true,
        toRecipients: true,
        ccRecipients: true,
        subject: true,
        snippet: true,
        hasAttachments: true,
        isRead: true,
        isStarred: true,
        isDraft: true,
        labels: true,
        receivedAt: true,
        uid: true,
      },
    });

    const hasNextPage = messages.length > limit;
    const items = hasNextPage ? messages.slice(0, -1) : messages;
    const nextCursor = hasNextPage ? items[items.length - 1]?.id : null;

    return {
      items,
      nextCursor,
      hasMore: hasNextPage,
    };
  }

  /**
   * Get a single message with its full body content.
   */
  async findOne(id: string) {
    const message = await this.prisma.message.findUnique({ where: { id } });
    if (!message) {
      throw new NotFoundException(`Message "${id}" not found`);
    }

    // Decrypt body if stored as encrypted reference
    let body: string | null = null;
    if (message.bodyRef) {
      body = this.retrieveBody(message.bodyRef);
    }

    return {
      ...message,
      body,
    };
  }

  /**
   * Full-text search across messages in an organization.
   * Searches subject, from, to, and snippet fields.
   */
  async search(
    orgId: string,
    query: string,
    mailboxId?: string,
    dateFrom?: string,
    dateTo?: string,
  ) {
    // Build the mailbox filter — only search mailboxes belonging to this org
    const mailboxFilter: Prisma.MailboxWhereInput = { orgId };
    if (mailboxId) {
      mailboxFilter.id = mailboxId;
    }

    const dateFilter: any = {};
    if (dateFrom) dateFilter.gte = new Date(dateFrom);
    if (dateTo) dateFilter.lte = new Date(dateTo);

    const messages = await this.prisma.message.findMany({
      where: {
        mailbox: { orgId, ...(mailboxId ? { id: mailboxId } : {}) },
        OR: [
          { subject: { contains: query, mode: 'insensitive' } },
          { fromEmail: { contains: query, mode: 'insensitive' } },
          { fromName: { contains: query, mode: 'insensitive' } },
          { snippet: { contains: query, mode: 'insensitive' } },
          { toRecipients: { contains: query, mode: 'insensitive' } },
        ],
        ...(Object.keys(dateFilter).length > 0
          ? { receivedAt: dateFilter }
          : {}),
      },
      orderBy: { receivedAt: 'desc' },
      take: 100,
      select: {
        id: true,
        mailboxId: true,
        folder: true,
        threadId: true,
        fromName: true,
        fromEmail: true,
        toRecipients: true,
        ccRecipients: true,
        subject: true,
        snippet: true,
        hasAttachments: true,
        isRead: true,
        isStarred: true,
        isDraft: true,
        labels: true,
        receivedAt: true,
      },
    });

    return messages;
  }

  /**
   * Queue an email for sending via BullMQ.
   * Returns the job ID for tracking.
   */
  async send(data: SendMessageData) {
    // Verify the mailbox exists
    const mailbox = await this.prisma.mailbox.findUnique({
      where: { id: data.mailboxId },
    });
    if (!mailbox) {
      throw new NotFoundException(`Mailbox "${data.mailboxId}" not found`);
    }

    const job = await this.emailQueue.add(
      'send',
      {
        mailboxId: data.mailboxId,
        from: `"${mailbox.displayName}" <${mailbox.email}>`,
        to: data.to,
        cc: data.cc ?? [],
        bcc: data.bcc ?? [],
        subject: data.subject,
        body: data.body,
        attachments: data.attachments ?? [],
      },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
      },
    );

    // Store a copy in the Sent folder
    await this.prisma.message.create({
      data: {
        mailboxId: data.mailboxId,
        folder: 'Sent',
        fromEmail: mailbox.email,
        fromName: mailbox.displayName,
        toRecipients: JSON.stringify(data.to),
        ccRecipients: data.cc ? JSON.stringify(data.cc) : null,
        subject: data.subject,
        snippet: data.body.substring(0, 200),
        bodyRef: this.storeBody(data.body),
        isDraft: false,
        isRead: true,
        hasAttachments: (data.attachments?.length ?? 0) > 0,
      },
    });

    return { jobId: job.id, status: 'queued' };
  }

  /**
   * Move a message to a different folder.
   */
  async move(id: string, targetFolder: string) {
    const message = await this.prisma.message.findUnique({ where: { id } });
    if (!message) {
      throw new NotFoundException(`Message "${id}" not found`);
    }

    return this.prisma.message.update({
      where: { id },
      data: { folder: targetFolder },
    });
  }

  /**
   * Toggle read/unread status of a message.
   */
  async mark(id: string, isRead: boolean) {
    const message = await this.prisma.message.findUnique({ where: { id } });
    if (!message) {
      throw new NotFoundException(`Message "${id}" not found`);
    }

    return this.prisma.message.update({
      where: { id },
      data: { isRead },
    });
  }

  /**
   * Delete a message.
   */
  async remove(id: string) {
    const message = await this.prisma.message.findUnique({ where: { id } });
    if (!message) {
      throw new NotFoundException(`Message "${id}" not found`);
    }

    await this.prisma.message.delete({ where: { id } });
    return { deleted: true };
  }

  /**
   * Get all messages in a thread.
   */
  async getThread(threadId: string) {
    const messages = await this.prisma.message.findMany({
      where: { threadId },
      orderBy: { receivedAt: 'asc' },
    });

    if (messages.length === 0) {
      throw new NotFoundException(`Thread "${threadId}" not found`);
    }

    return messages;
  }

  // ── Private helpers ──────────────────────────────────────────────

  /**
   * Store body content and return a reference key.
   * In production this would write to S3/blob storage.
   * For now, we use an encrypted inline reference.
   */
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

  /**
   * Retrieve body content from a stored reference.
   */
  private retrieveBody(bodyRef: string): string {
    if (!bodyRef.startsWith('body:')) {
      return bodyRef; // Plaintext fallback
    }
    const algorithm = 'aes-256-gcm';
    const key = Buffer.from(
      process.env.CREDENTIAL_ENCRYPTION_KEY ?? '0123456789abcdef0123456789abcdef',
      'hex',
    );
    const [, ivHex, authTagHex, ciphertext] = bodyRef.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const decipher = crypto.createDecipheriv(algorithm, key, iv);
    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }
}
