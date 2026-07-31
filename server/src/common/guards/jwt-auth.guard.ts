import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import * as bcrypt from 'bcryptjs';
import { IS_PUBLIC_KEY } from '../../auth/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';

const API_KEY_PREFIX = 'uq_';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const apiKeyHeader = request.headers?.['x-api-key'];

    // External API consumers authenticate with a scoped API key instead of a
    // user JWT. If one is present, validate it here rather than falling
    // through to passport-jwt (which would reject a non-JWT header value).
    if (typeof apiKeyHeader === 'string' && apiKeyHeader.length > 0) {
      const user = await this.validateApiKey(apiKeyHeader);
      request.user = user;
      return true;
    }

    return super.canActivate(context) as Promise<boolean>;
  }

  private async validateApiKey(rawKey: string) {
    if (!rawKey.startsWith(API_KEY_PREFIX)) {
      throw new UnauthorizedException('Invalid API key');
    }

    const keyPrefix = rawKey.substring(0, 8);
    const candidates = await this.prisma.apiKey.findMany({ where: { keyPrefix } });

    for (const candidate of candidates) {
      const matches = await bcrypt.compare(rawKey, candidate.keyHash);
      if (!matches) continue;

      if (candidate.expiresAt && candidate.expiresAt < new Date()) {
        throw new UnauthorizedException('API key has expired');
      }

      this.prisma.apiKey
        .update({ where: { id: candidate.id }, data: { lastUsedAt: new Date() } })
        .catch(() => undefined);

      const user = await this.prisma.user.findUnique({ where: { id: candidate.userId } });
      if (!user) {
        throw new UnauthorizedException('API key owner no longer exists');
      }

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        orgId: user.orgId,
        avatarUrl: user.avatarUrl,
        emailVerified: user.emailVerified,
        twoFaEnabled: user.twoFaEnabled,
        apiKeyScopes: candidate.scopes,
      };
    }

    throw new UnauthorizedException('Invalid or revoked API key');
  }
}
