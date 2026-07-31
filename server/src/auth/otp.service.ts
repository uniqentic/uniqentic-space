import { Injectable, Logger, UnauthorizedException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import * as nodemailer from 'nodemailer';
import { OtpPurpose } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import {
  OTP_SMTP_HOST,
  OTP_SMTP_PORT,
  OTP_SMTP_USER,
  OTP_SMTP_PASSWORD,
  OTP_FROM_EMAIL,
} from '../common/config/env';

const OTP_LENGTH = 6;
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ATTEMPTS = 5;

const PURPOSE_COPY: Record<OtpPurpose, { subject: string; heading: string }> = {
  SIGNUP_VERIFICATION: {
    subject: 'Verify your Uniqentic Space account',
    heading: 'Confirm your email address',
  },
  LOGIN_2FA: {
    subject: 'Your Uniqentic Space sign-in code',
    heading: 'Two-factor sign-in code',
  },
};

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);
  private transporter: nodemailer.Transporter;

  constructor(private readonly prisma: PrismaService) {
    this.transporter = nodemailer.createTransport({
      host: OTP_SMTP_HOST,
      port: OTP_SMTP_PORT,
      secure: OTP_SMTP_PORT === 465,
      auth: { user: OTP_SMTP_USER, pass: OTP_SMTP_PASSWORD },
    });
  }

  /** Generates a new OTP for the user, stores its hash, and emails it. Returns the otpId to hand back to the client. */
  async createAndSend(userId: string, email: string, purpose: OtpPurpose): Promise<{ otpId: string }> {
    const code = generateNumericCode(OTP_LENGTH);
    const codeHash = await bcrypt.hash(code, 10);

    const otp = await this.prisma.otpCode.create({
      data: {
        userId,
        codeHash,
        purpose,
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
      select: { id: true },
    });

    await this.sendEmail(email, code, purpose);

    return { otpId: otp.id };
  }

  /** Invalidates any still-usable OTP and issues a fresh one for the same user/purpose. */
  async resend(otpId: string): Promise<{ otpId: string }> {
    const existing = await this.prisma.otpCode.findUnique({ where: { id: otpId } });
    if (!existing) {
      throw new BadRequestException('Invalid or expired verification request');
    }

    const user = await this.prisma.user.findUnique({ where: { id: existing.userId } });
    if (!user) {
      throw new BadRequestException('Account no longer exists');
    }

    // Consume the old code so it can't be raced against the new one.
    if (!existing.consumedAt) {
      await this.prisma.otpCode.update({
        where: { id: otpId },
        data: { consumedAt: new Date() },
      });
    }

    return this.createAndSend(user.id, user.email, existing.purpose);
  }

  /** Verifies a submitted code against the stored OTP. Throws on any failure; returns the userId on success. */
  async verify(otpId: string, code: string, purpose: OtpPurpose): Promise<{ userId: string }> {
    const otp = await this.prisma.otpCode.findUnique({ where: { id: otpId } });

    if (!otp || otp.purpose !== purpose) {
      throw new UnauthorizedException('Invalid verification code');
    }
    if (otp.consumedAt) {
      throw new UnauthorizedException('This code has already been used');
    }
    if (otp.expiresAt < new Date()) {
      throw new UnauthorizedException('This code has expired — request a new one');
    }
    if (otp.attempts >= MAX_ATTEMPTS) {
      throw new UnauthorizedException('Too many incorrect attempts — request a new code');
    }

    const matches = await bcrypt.compare(code, otp.codeHash);
    if (!matches) {
      await this.prisma.otpCode.update({
        where: { id: otpId },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException('Invalid verification code');
    }

    await this.prisma.otpCode.update({
      where: { id: otpId },
      data: { consumedAt: new Date() },
    });

    return { userId: otp.userId };
  }

  private async sendEmail(to: string, code: string, purpose: OtpPurpose): Promise<void> {
    const copy = PURPOSE_COPY[purpose];
    try {
      await this.transporter.sendMail({
        from: `"Uniqentic Space" <${OTP_FROM_EMAIL}>`,
        to,
        subject: copy.subject,
        text: `${copy.heading}\n\nYour verification code is: ${code}\n\nThis code expires in 10 minutes. If you didn't request this, you can ignore this email.`,
        html: `
          <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto;">
            <h2 style="color: #1e1b4b;">${copy.heading}</h2>
            <p style="color: #475569; font-size: 14px;">Use the code below to continue. It expires in 10 minutes.</p>
            <div style="font-size: 32px; font-weight: 700; letter-spacing: 8px; background: #f1f5f9; padding: 16px 24px; border-radius: 12px; text-align: center; margin: 24px 0; color: #1e1b4b;">
              ${code}
            </div>
            <p style="color: #94a3b8; font-size: 12px;">If you didn't request this, you can safely ignore this email.</p>
          </div>
        `,
      });
    } catch (err: any) {
      this.logger.error(`Failed to send OTP email to ${to}: ${err.message}`);
      throw new BadRequestException('Failed to send verification email. Please try again shortly.');
    }
  }
}

function generateNumericCode(length: number): string {
  const max = 10 ** length;
  const code = crypto.randomInt(0, max);
  return code.toString().padStart(length, '0');
}
