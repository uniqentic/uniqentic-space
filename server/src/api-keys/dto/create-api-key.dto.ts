import { ArrayNotEmpty, IsArray, IsIn, IsString, MinLength } from 'class-validator';

const SCOPES = ['read', 'send', 'manage-mailboxes', 'admin'];

export class CreateApiKeyDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsIn(SCOPES, { each: true })
  scopes!: string[];
}
