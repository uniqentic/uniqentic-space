import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
  Logger,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from './decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { InviteDto } from './dto/invite.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';
import { ToggleTwoFaDto } from './dto/toggle-2fa.dto';
import { UserRole } from '@prisma/client';

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private readonly authService: AuthService) {}

  // ── POST /v1/auth/signup ──────────────────────────────────────────
  // Creates the account and emails a verification code; does not log in yet.

  @Post('signup')
  @Throttle({ medium: { limit: 5, ttl: 10 * 60 * 1000 } })
  @HttpCode(HttpStatus.CREATED)
  async signup(@Body() dto: SignupDto) {
    return this.authService.signup(dto.name, dto.email, dto.password, dto.orgName);
  }

  // ── POST /v1/auth/verify-signup-otp ───────────────────────────────
  // Completes signup: confirms the emailed code and issues a session.

  @Post('verify-signup-otp')
  @Throttle({ medium: { limit: 10, ttl: 10 * 60 * 1000 } })
  @HttpCode(HttpStatus.OK)
  async verifySignupOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifySignupOtp(dto.otpId, dto.code);
  }

  // ── POST /v1/auth/login ───────────────────────────────────────────
  // Returns a session directly, or { requiresOtp: true, otpId } if 2FA is on.

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
  }

  // ── POST /v1/auth/verify-login-otp ────────────────────────────────
  // Completes a 2FA-gated login.

  @Post('verify-login-otp')
  @Throttle({ medium: { limit: 10, ttl: 10 * 60 * 1000 } })
  @HttpCode(HttpStatus.OK)
  async verifyLoginOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyLoginOtp(dto.otpId, dto.code);
  }

  // ── POST /v1/auth/resend-otp ──────────────────────────────────────

  @Post('resend-otp')
  @Throttle({ medium: { limit: 5, ttl: 10 * 60 * 1000 } })
  @HttpCode(HttpStatus.OK)
  async resendOtp(@Body() dto: ResendOtpDto) {
    return this.authService.resendOtp(dto.otpId);
  }

  // ── POST /v1/auth/2fa ─────────────────────────────────────────────
  // Enable/disable email-based 2FA for the current user (requires password).

  @Post('2fa')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async setTwoFactor(@CurrentUser() user: { id: string }, @Body() dto: ToggleTwoFaDto) {
    return this.authService.setTwoFactorEnabled(user.id, dto.password, dto.enabled);
  }

  // ── POST /v1/auth/invite ──────────────────────────────────────────

  @Post('invite')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  async inviteUser(
    @Body() dto: InviteDto,
    @CurrentUser() user: { id: string; orgId: string; role: UserRole },
  ) {
    return this.authService.inviteUser(dto.email, dto.role, user.orgId, user.id);
  }

  // ── GET /v1/auth/me ───────────────────────────────────────────────

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getProfile(@CurrentUser() user: { id: string }) {
    return this.authService.getUserProfile(user.id);
  }

  // ── POST /v1/auth/logout ──────────────────────────────────────────

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const authHeader = req.headers.authorization;
    const token = authHeader?.replace('Bearer ', '') || '';
    await this.authService.logout(user.id, token);
    return { message: 'Logged out successfully' };
  }
}
