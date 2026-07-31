import { IsBoolean } from 'class-validator';

export class MarkMessageDto {
  @IsBoolean()
  isRead!: boolean;
}
