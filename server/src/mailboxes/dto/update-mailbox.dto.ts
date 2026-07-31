import { PartialType, OmitType } from '@nestjs/mapped-types';
import { CreateMailboxDto } from './create-mailbox.dto';

// Email is immutable after creation — the service also enforces this, but
// keeping it out of the DTO means a client can't even attempt to send it.
export class UpdateMailboxDto extends PartialType(
  OmitType(CreateMailboxDto, ['email'] as const),
) {}
