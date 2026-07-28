import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { CommonModule } from './common/common.module';
import { PrismaModule } from './common/prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { MailboxesModule } from './mailboxes/mailboxes.module';
import { MessagesModule } from './messages/messages.module';
import { TeamModule } from './team/team.module';
import { ApiKeysModule } from './api-keys/api-keys.module';
import { ImapWorkerModule } from './imap-worker/imap-worker.module';
import { WebSocketGateway } from './common/websocket.gateway';

@Module({
  imports: [
    // ── Prisma ORM (global) ────────────────────────────────────────
    PrismaModule,

    // ── Common module (guards, decorators) ─────────────────────────
    CommonModule,

    // ── Rate limiting ──────────────────────────────────────────────
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 1000,
        limit: 3,
      },
      {
        name: 'medium',
        ttl: 10000,
        limit: 20,
      },
      {
        name: 'long',
        ttl: 60000,
        limit: 100,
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
  providers: [WebSocketGateway],
})
export class AppModule {}
