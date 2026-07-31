import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';

const SECURITY_MODES = ['SSL', 'TLS', 'STARTTLS', 'NONE'];
const AUTH_TYPES = ['PASSWORD', 'APP_PASSWORD', 'OAUTH2'];

export class CreateMailboxDto {
  @IsString()
  @MinLength(1)
  displayName!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  imapHost!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  imapPort?: number;

  @IsOptional()
  @IsIn(SECURITY_MODES)
  imapSecurity?: string;

  @IsString()
  @MinLength(1)
  smtpHost!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  smtpPort?: number;

  @IsOptional()
  @IsIn(SECURITY_MODES)
  smtpSecurity?: string;

  @IsOptional()
  @IsIn(AUTH_TYPES)
  authType?: string;

  /** Raw credential (password/app password/oauth token). Encrypted before storage — never persisted or returned as plaintext. */
  @IsOptional()
  @IsString()
  @MinLength(1)
  password?: string;

  @IsOptional()
  @IsString()
  tag?: string;

  @IsOptional()
  @IsString()
  folderScope?: string;

  @IsOptional()
  @IsString()
  signature?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  dailySendLimit?: number;
}
