import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { Queue, Worker } from 'bullmq';
import * as nodemailer from 'nodemailer';
import * as crypto from 'crypto';
import { decryptSecret, encryptBody, decryptBody } from '../common/config/credential-crypto';

export interface SendMessageData {
  mailboxId: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  inReplyTo?: string;  // Original message's Message-ID header for threading
  threadId?: string;   // Thread ID to link the sent copy to its thread
  references?: string; // References header for threading (space-separated message-ids)
  draftId?: string;    // If sending from a saved draft, delete it once sent
  attachments?: Array<{
    filename: string;
    content: string; // base64
    contentType: string;
  }>;
}

export interface SaveDraftData {
  mailboxId: string;
  to?: string[];
  cc?: string[];
  bcc?: string[];
  subject?: string;
  body?: string;
  attachments?: Array<{
    filename: string;
    content: string;
    contentType: string;
  }>;
}

@Injectable()
export class MessagesService implements OnModuleDestroy {
  private readonly logger = new Logger(MessagesService.name);
  private emailQueue: Queue;
  private emailWorker: Worker;

  constructor(private readonly prisma: PrismaService) {
    const redisConnection = {
      host: process.env.REDIS_HOST ?? 'localhost',
      port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
      password: process.env.REDIS_PASSWORD,
    };

    this.emailQueue = new Queue('email-send', { connection: redisConnection });

    this.emailWorker = new Worker(
      'email-send',
      async (job) => {
        const { mailboxId, from, to, cc, bcc, subject, body, attachments, inReplyTo, references, msgid } = job.data;
        this.logger.log(`Processing send job for mailbox ${mailboxId}`);

        const mailbox = await this.prisma.mailbox.findUnique({ where: { id: mailboxId } });
        if (!mailbox) {
          throw new Error(`Mailbox ${mailboxId} not found`);
        }

        const password = mailbox.credentialRef
          ? decryptSecret(mailbox.credentialRef)
          : '';

        const transporter = nodemailer.createTransport({
          host: mailbox.smtpHost,
          port: mailbox.smtpPort,
          secure: mailbox.smtpSecurity === 'SSL' || mailbox.smtpSecurity === 'TLS',
          auth: { user: mailbox.email, pass: password },
        });

        // Convert plain text line breaks to <br> for HTML email
        const htmlBody = body
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\r\n/g, '<br>')
          .replace(/\n/g, '<br>');

        const mailOptions: nodemailer.SendMailOptions = {
          from,
          to: to.join(','),
          cc: cc?.length ? cc.join(',') : undefined,
          bcc: bcc?.length ? bcc.join(',') : undefined,
          subject,
          html: htmlBody,
          text: body,
          // Pin the outgoing Message-ID to the one we stored for the Sent-folder
          // copy, so a reply's In-Reply-To/References can be matched back to it.
          messageId: msgid ? `<${msgid}>` : undefined,
          inReplyTo: inReplyTo || undefined,
          references: references || undefined,
          attachments: attachments?.map((att: any) => ({
            filename: att.filename,
            content: Buffer.from(att.content, 'base64'),
            contentType: att.contentType,
          })),
        };

        const result = await transporter.sendMail(mailOptions);
        this.logger.log(`Email sent via ${mailbox.smtpHost}: ${result.messageId}`);
        transporter.close();

        return { messageId: result.messageId };
      },
      {
        connection: redisConnection,
        concurrency: 5,
      },
    );

    this.emailWorker.on('failed', (job, err) => {
      this.logger.error(`Send job ${job?.id} failed: ${err.message}`);
    });

    this.emailWorker.on('completed', (job) => {
      this.logger.log(`Send job ${job?.id} completed`);
    });
  }

  async onModuleDestroy() {
    await this.emailWorker.close();
    await this.emailQueue.close();
  }

  /**
   * Paginated message list for a mailbox folder.
   * Uses cursor-based pagination for efficient scrolling.
   */
  async findAll(
    orgId: string,
    mailboxId: string,
    folder: string = 'INBOX',
    cursor?: string,
    limit: number = 50,
  ) {
    // Verify the mailbox belongs to this org
    const mailbox = await this.prisma.mailbox.findFirst({
      where: { id: mailboxId, orgId },
    });
    if (!mailbox) {
      throw new ForbiddenException('Mailbox does not belong to this organization');
    }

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
        msgid: true,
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
  async findOne(orgId: string, id: string) {
    const message = await this.prisma.message.findUnique({ where: { id } });
    if (!message) {
      throw new NotFoundException(`Message "${id}" not found`);
    }

    // Verify the message's mailbox belongs to this org
    const mailbox = await this.prisma.mailbox.findFirst({
      where: { id: message.mailboxId, orgId },
    });
    if (!mailbox) {
      throw new ForbiddenException('Message does not belong to this organization');
    }

    // Decrypt body if stored as encrypted reference
    let body: string | null = null;
    if (message.bodyRef) {
      body = decryptBody(message.bodyRef);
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
  async send(orgId: string, data: SendMessageData) {
    // Verify the mailbox exists and belongs to this org
    const mailbox = await this.prisma.mailbox.findFirst({
      where: { id: data.mailboxId, orgId },
    });
    if (!mailbox) {
      throw new ForbiddenException('Mailbox does not belong to this organization');
    }

    // Generate a unique Message-ID for this outgoing email
    const msgid = `${crypto.randomUUID()}@uniqentic.com`;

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
        inReplyTo: data.inReplyTo,
        references: data.references,
        attachments: data.attachments ?? [],
        msgid,
      },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
      },
    );

    // Convert plain text line breaks to <br> for HTML rendering
    const displayBody = data.body
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\r\n/g, '<br>')
      .replace(/\n/g, '<br>');

    // Store a copy in the Sent folder with the generated msgid.
    // A brand-new message (no threadId supplied) becomes the root of its own
    // thread — using its own msgid — so a later reply has something to link to.
    await this.prisma.message.create({
      data: {
        mailboxId: data.mailboxId,
        folder: 'Sent',
        threadId: data.threadId || msgid,
        fromEmail: mailbox.email,
        fromName: mailbox.displayName,
        toRecipients: JSON.stringify(data.to),
        ccRecipients: data.cc ? JSON.stringify(data.cc) : null,
        subject: data.subject,
        snippet: data.body.replace(/\s+/g, ' ').trim().substring(0, 300),
        bodyRef: encryptBody(displayBody),
        isDraft: false,
        isRead: true,
        hasAttachments: (data.attachments?.length ?? 0) > 0,
        msgid,
      },
    });

    // If this send originated from a saved draft, remove the draft now that
    // it's been sent — scoped to the org so a foreign draftId can't delete
    // another org's message.
    if (data.draftId) {
      await this.prisma.message.deleteMany({
        where: { id: data.draftId, isDraft: true, mailbox: { orgId } },
      });
    }

    return { jobId: job.id, status: 'queued' };
  }

  /**
   * Save a new draft in the Drafts folder.
   */
  async saveDraft(orgId: string, data: SaveDraftData) {
    const mailbox = await this.prisma.mailbox.findFirst({
      where: { id: data.mailboxId, orgId },
    });
    if (!mailbox) {
      throw new ForbiddenException('Mailbox does not belong to this organization');
    }

    return this.prisma.message.create({
      data: {
        mailboxId: data.mailboxId,
        folder: 'Drafts',
        fromEmail: mailbox.email,
        fromName: mailbox.displayName,
        toRecipients: JSON.stringify(data.to ?? []),
        ccRecipients: data.cc ? JSON.stringify(data.cc) : null,
        subject: data.subject ?? '',
        snippet: (data.body ?? '').replace(/\s+/g, ' ').trim().substring(0, 300),
        bodyRef: encryptBody(data.body ?? ''),
        isDraft: true,
        isRead: true,
        hasAttachments: (data.attachments?.length ?? 0) > 0,
      },
      select: { id: true },
    });
  }

  /**
   * Update an existing draft in place.
   */
  async updateDraft(orgId: string, id: string, data: SaveDraftData) {
    const existing = await this.prisma.message.findFirst({
      where: { id, mailbox: { orgId } },
    });
    if (!existing) {
      throw new NotFoundException(`Draft "${id}" not found`);
    }
    if (!existing.isDraft) {
      throw new BadRequestException('Message is not a draft');
    }

    return this.prisma.message.update({
      where: { id },
      data: {
        mailboxId: data.mailboxId,
        toRecipients: JSON.stringify(data.to ?? []),
        ccRecipients: data.cc ? JSON.stringify(data.cc) : null,
        subject: data.subject ?? '',
        snippet: (data.body ?? '').replace(/\s+/g, ' ').trim().substring(0, 300),
        bodyRef: encryptBody(data.body ?? ''),
        hasAttachments: (data.attachments?.length ?? 0) > 0,
      },
      select: { id: true },
    });
  }

  /**
   * Move a message to a different folder.
   */
  async move(orgId: string, id: string, targetFolder: string) {
    const message = await this.prisma.message.findUnique({ where: { id } });
    if (!message) {
      throw new NotFoundException(`Message "${id}" not found`);
    }

    // Verify the message's mailbox belongs to this org
    const mailbox = await this.prisma.mailbox.findFirst({
      where: { id: message.mailboxId, orgId },
    });
    if (!mailbox) {
      throw new ForbiddenException('Message does not belong to this organization');
    }

    return this.prisma.message.update({
      where: { id },
      data: { folder: targetFolder },
    });
  }

  /**
   * Toggle read/unread status of a message.
   */
  async mark(orgId: string, id: string, isRead: boolean) {
    const message = await this.prisma.message.findUnique({ where: { id } });
    if (!message) {
      throw new NotFoundException(`Message "${id}" not found`);
    }

    // Verify the message's mailbox belongs to this org
    const mailbox = await this.prisma.mailbox.findFirst({
      where: { id: message.mailboxId, orgId },
    });
    if (!mailbox) {
      throw new ForbiddenException('Message does not belong to this organization');
    }

    return this.prisma.message.update({
      where: { id },
      data: { isRead },
    });
  }

  /**
   * Toggle star/unstar status of a message.
   */
  async toggleStar(orgId: string, id: string) {
    const message = await this.prisma.message.findUnique({ where: { id } });
    if (!message) {
      throw new NotFoundException(`Message "${id}" not found`);
    }

    // Verify the message's mailbox belongs to this org
    const mailbox = await this.prisma.mailbox.findFirst({
      where: { id: message.mailboxId, orgId },
    });
    if (!mailbox) {
      throw new ForbiddenException('Message does not belong to this organization');
    }

    return this.prisma.message.update({
      where: { id },
      data: { isStarred: !message.isStarred },
    });
  }

  /**
   * Set the labels on every message in a thread (scoped to the org via the
   * owning mailbox). Replaces the label set rather than merging it.
   */
  async updateLabels(orgId: string, threadId: string, labels: string[]) {
    const messages = await this.prisma.message.findMany({
      where: { threadId, mailbox: { orgId } },
      select: { id: true },
    });
    if (messages.length === 0) {
      throw new NotFoundException(`Thread "${threadId}" not found`);
    }

    await this.prisma.message.updateMany({
      where: { id: { in: messages.map((m) => m.id) } },
      data: { labels },
    });

    return { threadId, labels };
  }

  /**
   * Delete a message.
   */
  async remove(orgId: string, id: string) {
    const message = await this.prisma.message.findUnique({ where: { id } });
    if (!message) {
      throw new NotFoundException(`Message "${id}" not found`);
    }

    // Verify the message's mailbox belongs to this org
    const mailbox = await this.prisma.mailbox.findFirst({
      where: { id: message.mailboxId, orgId },
    });
    if (!mailbox) {
      throw new ForbiddenException('Message does not belong to this organization');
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

}
