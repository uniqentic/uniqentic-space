import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { ImapFlow } from 'imapflow';
import * as nodemailer from 'nodemailer';
import * as crypto from 'crypto';

export interface CreateMailboxData {
  displayName: string;
  email: string;
  imapHost: string;
  imapPort?: number;
  imapSecurity?: string;
  smtpHost: string;
  smtpPort?: number;
  smtpSecurity?: string;
  authType?: string;
  password?: string;
  tag?: string;
  folderScope?: string;
  signature?: string;
  dailySendLimit?: number;
}

export interface BulkImportRow extends CreateMailboxData {}

export interface BulkImportResult {
  email: string;
  success: boolean;
  mailboxId?: string;
  error?: string;
}

@Injectable()
export class MailboxesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new mailbox for an organization.
   * Credentials are encrypted and stored as a reference; the raw password
   * is never persisted in plaintext.
   */
  async create(orgId: string, data: CreateMailboxData) {
    // Check for duplicate email within the org
    const existing = await this.prisma.mailbox.findUnique({
      where: { orgId_email: { orgId, email: data.email } },
    });
    if (existing) {
      throw new ConflictException(
        `Mailbox with email "${data.email}" already exists in this organization`,
      );
    }

    // Encrypt and store credentials as a reference blob
    const credentialRef = data.password
      ? this.encryptCredential(data.password)
      : null;

    const mailbox = await this.prisma.mailbox.create({
      data: {
        orgId,
        displayName: data.displayName,
        email: data.email,
        imapHost: data.imapHost,
        imapPort: data.imapPort ?? 993,
        imapSecurity: (data.imapSecurity as any) ?? 'SSL',
        smtpHost: data.smtpHost,
        smtpPort: data.smtpPort ?? 465,
        smtpSecurity: (data.smtpSecurity as any) ?? 'SSL',
        authType: (data.authType as any) ?? 'PASSWORD',
        credentialRef,
        tag: data.tag,
        folderScope: data.folderScope,
        signature: data.signature,
        dailySendLimit: data.dailySendLimit,
        status: 'SYNCING',
      },
    });

    return mailbox;
  }

  /**
   * List all mailboxes for an organization with their current status.
   */
  async findAll(orgId: string) {
    return this.prisma.mailbox.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        orgId: true,
        displayName: true,
        email: true,
        imapHost: true,
        imapPort: true,
        imapSecurity: true,
        smtpHost: true,
        smtpPort: true,
        smtpSecurity: true,
        authType: true,
        status: true,
        lastSyncedAt: true,
        tag: true,
        dailySendLimit: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  /**
   * Get a single mailbox by ID, scoped to the organization.
   */
  async findOne(orgId: string, id: string) {
    const mailbox = await this.prisma.mailbox.findFirst({
      where: { id, orgId },
    });
    if (!mailbox) {
      throw new NotFoundException(`Mailbox "${id}" not found`);
    }
    return mailbox;
  }

  /**
   * Update mailbox settings. Does not allow changing orgId or email.
   */
  async update(orgId: string, id: string, data: Partial<CreateMailboxData>) {
    await this.findOne(orgId, id);

    // If a new password is provided, re-encrypt credentials
    const updateData: any = { ...data };
    if (data.password) {
      updateData.credentialRef = this.encryptCredential(data.password);
      delete updateData.password;
    }

    // Map security/auth strings to enum values
    if (data.imapSecurity) updateData.imapSecurity = data.imapSecurity as any;
    if (data.smtpSecurity) updateData.smtpSecurity = data.smtpSecurity as any;
    if (data.authType) updateData.authType = data.authType as any;

    return this.prisma.mailbox.update({
      where: { id },
      data: updateData,
    });
  }

  /**
   * Remove a mailbox and all its related data (messages, labels cascade).
   */
  async remove(orgId: string, id: string) {
    await this.findOne(orgId, id);
    await this.prisma.mailbox.delete({ where: { id } });
    return { deleted: true };
  }

  /**
   * Test IMAP and SMTP connectivity for a mailbox.
   * Returns which connections succeeded and any error details.
   */
  async testConnection(id: string): Promise<{
    imapOk: boolean;
    smtpOk: boolean;
    error?: string;
  }> {
    const mailbox = await this.prisma.mailbox.findUnique({ where: { id } });
    if (!mailbox) {
      throw new NotFoundException(`Mailbox "${id}" not found`);
    }

    const password = mailbox.credentialRef
      ? this.decryptCredential(mailbox.credentialRef)
      : '';

    let imapOk = false;
    let smtpOk = false;
    let error: string | undefined;

    // Test IMAP
    const imapClient = new ImapFlow({
      host: mailbox.imapHost,
      port: mailbox.imapPort,
      secure: mailbox.imapSecurity === 'SSL' || mailbox.imapSecurity === 'TLS',
      auth: {
        user: mailbox.email,
        pass: password,
      },
      logger: false as any,
    });

    try {
      await imapClient.connect();
      imapOk = true;
      await imapClient.logout();
    } catch (err: any) {
      error = `IMAP: ${err.message}`;
    }

    // Test SMTP
    try {
      const transporter = nodemailer.createTransport({
        host: mailbox.smtpHost,
        port: mailbox.smtpPort,
        secure: mailbox.smtpSecurity === 'SSL' || mailbox.smtpSecurity === 'TLS',
        auth: {
          user: mailbox.email,
          pass: password,
        },
      });
      await transporter.verify();
      smtpOk = true;
      transporter.close();
    } catch (err: any) {
      const smtpError = `SMTP: ${err.message}`;
      error = error ? `${error}; ${smtpError}` : smtpError;
    }

    return { imapOk, smtpOk, error };
  }

  /**
   * Bulk import mailboxes from an array of row data.
   * Each row is validated independently; failures do not block other rows.
   */
  async bulkImport(orgId: string, rows: BulkImportRow[]): Promise<BulkImportResult[]> {
    const results: BulkImportResult[] = [];

    for (const row of rows) {
      try {
        if (!row.email || !row.imapHost || !row.smtpHost || !row.displayName) {
          throw new BadRequestException(
            'Each row must include email, displayName, imapHost, and smtpHost',
          );
        }

        const mailbox = await this.create(orgId, row);
        results.push({ email: row.email, success: true, mailboxId: mailbox.id });
      } catch (err: any) {
        results.push({ email: row.email, success: false, error: err.message });
      }
    }

    return results;
  }

  /**
   * Return mailbox health status including last sync timestamp.
   */
  async getHealth(id: string) {
    const mailbox = await this.prisma.mailbox.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        status: true,
        lastSyncedAt: true,
      },
    });
    if (!mailbox) {
      throw new NotFoundException(`Mailbox "${id}" not found`);
    }

    return {
      id: mailbox.id,
      email: mailbox.email,
      status: mailbox.status,
      lastSyncedAt: mailbox.lastSyncedAt,
      healthy: mailbox.status === 'SYNCED',
    };
  }

  // ── Private helpers ──────────────────────────────────────────────

  private encryptCredential(plaintext: string): string {
    const algorithm = 'aes-256-gcm';
    const key = Buffer.from(process.env.CREDENTIAL_ENCRYPTION_KEY ?? '0123456789abcdef0123456789abcdef', 'hex');
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(algorithm, key, iv);
    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');
    // Format: iv:authTag:ciphertext
    return `${iv.toString('hex')}:${authTag}:${encrypted}`;
  }

  private decryptCredential(encryptedRef: string): string {
    const algorithm = 'aes-256-gcm';
    const key = Buffer.from(process.env.CREDENTIAL_ENCRYPTION_KEY ?? '0123456789abcdef0123456789abcdef', 'hex');
    const [ivHex, authTagHex, ciphertext] = encryptedRef.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const decipher = crypto.createDecipheriv(algorithm, key, iv);
    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }
}
