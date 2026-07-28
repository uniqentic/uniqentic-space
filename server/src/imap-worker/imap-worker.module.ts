import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma/prisma.module';
import { ImapWorkerService } from './imap-worker.service';

@Module({
  imports: [PrismaModule],
  providers: [ImapWorkerService],
  exports: [ImapWorkerService],
})
export class ImapWorkerModule {}
