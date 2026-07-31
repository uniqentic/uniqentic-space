import { IsUUID } from 'class-validator';

export class ResendOtpDto {
  @IsUUID()
  otpId!: string;
}
