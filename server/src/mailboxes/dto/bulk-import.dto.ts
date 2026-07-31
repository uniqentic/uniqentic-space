import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, ValidateNested } from 'class-validator';
import { CreateMailboxDto } from './create-mailbox.dto';

export class BulkImportDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => CreateMailboxDto)
  rows!: CreateMailboxDto[];
}
