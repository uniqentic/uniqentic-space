import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../common/prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import { UserRole, InvStatus, OtpPurpose } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import { OtpService } from './otp.service';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly otpService: OtpService,
  ) {}

  // ── Signup ────────────────────────────────────────────────────────
  // Signup no longer issues a session directly — it creates the account
  // (unverified) and emails an OTP. verifySignupOtp() completes the flow.

  async signup(name: string, email: string, password: string, orgName: string) {
    // Check if user already exists
    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new ConflictException('A user with this email already exists');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Generate a slug from the org name
    const slug = this.generateSlug(orgName);

    // Create organization + user in a transaction
    const result = await this.prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: orgName,
          slug,
        },
      });

      const user = await tx.user.create({
        data: {
          email,
          name,
          passwordHash,
          role: UserRole.OWNER,
          orgId: organization.id,
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          orgId: true,
          avatarUrl: true,
          emailVerified: true,
          twoFaEnabled: true,
          createdAt: true,
        },
      });

      return { organization, user };
    });

    const { otpId } = await this.otpService.createAndSend(
      result.user.id,
      result.user.email,
      OtpPurpose.SIGNUP_VERIFICATION,
    );

    this.logger.log(`User signed up (pending verification): ${email} (org: ${result.organization.name})`);

    return {
      otpId,
      email: result.user.email,
      message: 'A verification code has been sent to your email address.',
    };
  }

  /** Completes signup: verifies the emailed OTP, marks the account verified, and issues a session. */
  async verifySignupOtp(otpId: string, code: string) {
    const { userId } = await this.otpService.verify(otpId, code, OtpPurpose.SIGNUP_VERIFICATION);

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { emailVerified: true, lastActiveAt: new Date() },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        orgId: true,
        avatarUrl: true,
        emailVerified: true,
        twoFaEnabled: true,
        createdAt: true,
      },
    });

    const accessToken = await this.createSession(user.id, user.email, user.orgId, user.role);

    this.logger.log(`Email verified, signup complete: ${user.email}`);

    return { accessToken, user };
  }

  // ── Login ─────────────────────────────────────────────────────────
  // If the account has 2FA enabled, login stops short of issuing a session
  // and instead emails an OTP; verifyLoginOtp() completes the sign-in.

  async login(email: string, password: string) {
    const user = await this.validateUser(email, password);

    if (user.twoFaEnabled) {
      const { otpId } = await this.otpService.createAndSend(user.id, user.email, OtpPurpose.LOGIN_2FA);
      this.logger.log(`2FA code sent for login: ${email}`);
      return {
        requiresOtp: true,
        otpId,
        email: user.email,
        message: 'Enter the code sent to your email to finish signing in.',
      };
    }

    // Update last active timestamp
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    });

    const accessToken = await this.createSession(user.id, user.email, user.orgId, user.role);

    this.logger.log(`User logged in: ${email}`);

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        orgId: user.orgId,
        avatarUrl: user.avatarUrl,
        emailVerified: user.emailVerified,
        twoFaEnabled: user.twoFaEnabled,
        createdAt: user.createdAt,
      },
    };
  }

  /** Completes a 2FA-gated login: verifies the emailed OTP and issues a session. */
  async verifyLoginOtp(otpId: string, code: string) {
    const { userId } = await this.otpService.verify(otpId, code, OtpPurpose.LOGIN_2FA);

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { lastActiveAt: new Date() },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        orgId: true,
        avatarUrl: true,
        emailVerified: true,
        twoFaEnabled: true,
        createdAt: true,
      },
    });

    const accessToken = await this.createSession(user.id, user.email, user.orgId, user.role);

    this.logger.log(`2FA login completed: ${user.email}`);

    return { accessToken, user };
  }

  /** Resends an OTP for either signup verification or 2FA login. */
  async resendOtp(otpId: string) {
    return this.otpService.resend(otpId);
  }

  /** Enable/disable email-based 2FA for the current user — requires the current password. */
  async setTwoFactorEnabled(userId: string, password: string, enabled: boolean) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Unable to verify your password');
    }
    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Incorrect password');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { twoFaEnabled: enabled },
      select: { id: true, twoFaEnabled: true },
    });

    this.logger.log(`2FA ${enabled ? 'enabled' : 'disabled'} for user ${userId}`);

    return updated;
  }

  // ── Session helper ───────────────────────────────────────────────

  private async createSession(userId: string, email: string, orgId: string, role: UserRole): Promise<string> {
    const accessToken = this.generateToken(userId, email, orgId, role);
    await this.prisma.session.create({
      data: {
        userId,
        token: accessToken,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      },
    });
    return accessToken;
  }

  // ── Validate User ─────────────────────────────────────────────────

  async validateUser(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        passwordHash: true,
        role: true,
        orgId: true,
        avatarUrl: true,
        emailVerified: true,
        twoFaEnabled: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException(
        'Account has no password set. Please use OAuth or reset your password.',
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Omit passwordHash from the returned object
    const { passwordHash: _, ...safeUser } = user;
    return safeUser;
  }

  // ── Generate Token ────────────────────────────────────────────────

  generateToken(userId: string, email: string, orgId: string, role: UserRole): string {
    const payload = { sub: userId, email, orgId, role };
    return this.jwtService.sign(payload);
  }

  // ── Invite User ───────────────────────────────────────────────────

  async inviteUser(email: string, role: UserRole, orgId: string, invitedByUserId: string) {
    // Verify the inviting user exists and belongs to this org
    const inviter = await this.prisma.user.findUnique({
      where: { id: invitedByUserId },
    });

    if (!inviter || inviter.orgId !== orgId) {
      throw new ForbiddenException(
        'You do not have permission to invite users to this organization',
      );
    }

    // Check if user already exists in this org
    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser && existingUser.orgId === orgId) {
      throw new ConflictException('This user is already a member of your organization');
    }

    // Check for existing pending invitation
    const existingInvitation = await this.prisma.invitation.findFirst({
      where: {
        email,
        orgId,
        status: InvStatus.PENDING,
      },
    });

    if (existingInvitation) {
      throw new ConflictException('A pending invitation already exists for this email');
    }

    // Generate a unique token for the invitation
    const token = uuidv4();

    // Set expiration to 7 days from now
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const invitation = await this.prisma.invitation.create({
      data: {
        orgId,
        email,
        role,
        token,
        invitedBy: invitedByUserId,
        status: InvStatus.PENDING,
        expiresAt,
      },
    });

    this.logger.log(`Invitation created: ${email} -> org ${orgId} as ${role}`);

    // TODO: Send invitation email via mailer service

    return invitation;
  }

  // ── Get User Profile ──────────────────────────────────────────────

  async getUserProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        orgId: true,
        avatarUrl: true,
        emailVerified: true,
        twoFaEnabled: true,
        lastActiveAt: true,
        createdAt: true,
        updatedAt: true,
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            plan: true,
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return user;
  }

  // ── Logout (invalidate session) ───────────────────────────────────

  async logout(userId: string, token: string) {
    // Delete the session record if it exists
    const session = await this.prisma.session.findUnique({ where: { token } });

    if (session) {
      await this.prisma.session.delete({ where: { id: session.id } });
    }

    // Always update lastActiveAt
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastActiveAt: new Date() },
    });

    this.logger.log(`User logged out: ${userId}`);
  }

  // ── Helpers ───────────────────────────────────────────────────────

  private generateSlug(name: string): string {
    const base = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    // Append a short random suffix to avoid collisions
    const suffix = Math.random().toString(36).substring(2, 6);
    return `${base}-${suffix}`;
  }
}
