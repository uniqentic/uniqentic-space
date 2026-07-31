import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { CommonModule } from './common/common.module';
import { PrismaModule } from './common/prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { MailboxesModule } from './mailboxes/mailboxes.module';
import { MessagesModule } from './messages/messages.module';
import { TeamModule } from './team/team.module';
import { ApiKeysModule } from './api-keys/api-keys.module';
import { ImapWorkerModule } from './imap-worker/imap-worker.module';
import { StreamGateway } from './common/websocket.gateway';

@Module({
  imports: [
    // ── Prisma ORM (global) ────────────────────────────────────────
    PrismaModule,

    // ── Common module (guards, decorators) ─────────────────────────
    CommonModule,

    // ── Rate limiting ──────────────────────────────────────────────
    // The app fires many parallel requests by design (e.g. loading INBOX +
    // Sent for every connected mailbox at once — an account with two dozen
    // mailboxes can easily produce 40-50 simultaneous requests on a single
    // refresh). These ceilings are set well above that so normal usage never
    // gets rate-limited, while still bounding real abuse.
    //
    // NOTE: every named throttler registered here applies to EVERY route by
    // default — @Throttle({name: {...}}) on a handler only overrides that
    // bucket's limit for that route, it does NOT scope the bucket to just
    // that route. So the tight OTP limit reuses the existing 'medium'
    // bucket's name (tightened per-route via @Throttle) instead of
    // introducing a new named bucket, which would otherwise silently apply
    // its (tight) default limit to every other route in the app too.
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 1000,
        limit: 50,
      },
      {
        name: 'medium',
        ttl: 10000,
        limit: 300,
      },
      {
        name: 'long',
        ttl: 60000,
        limit: 1000,
      },
    ]),

    // ── Feature modules ────────────────────────────────────────────
    AuthModule,
    MailboxesModule,
    MessagesModule,
    TeamModule,
    ApiKeysModule,
    ImapWorkerModule,
  ],
  providers: [StreamGateway, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
