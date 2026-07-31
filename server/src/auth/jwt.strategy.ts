import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { PrismaService } from '../common/prisma/prisma.service';
import { JWT_SECRET } from '../common/config/env';

export interface JwtPayload {
  sub: string;
  email: string;
  orgId: string;
  role: string;
  iat?: number;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: JWT_SECRET,
      passReqToCallback: true,
    });
  }

  async validate(req: Request, payload: JwtPayload) {
    // Reject tokens whose session has been logged out / revoked, even if the
    // JWT itself is still cryptographically valid and unexpired.
    const token = ExtractJwt.fromAuthHeaderAsBearerToken()(req);
    if (token) {
      const session = await this.prisma.session.findUnique({ where: { token } });
      if (!session || session.expiresAt < new Date()) {
        throw new UnauthorizedException('Session has expired or been logged out');
      }
    }

    // Verify the user still exists and is active
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        orgId: true,
        avatarUrl: true,
        emailVerified: true,
        twoFaEnabled: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }

    // Attach the full user object to the request
    return user;
  }
}
