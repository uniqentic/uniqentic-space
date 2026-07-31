import { IsBoolean, IsString, MinLength } from 'class-validator';

export class ToggleTwoFaDto {
  @IsString()
  @MinLength(1)
  password!: string;

  @IsBoolean()
  enabled!: boolean;
}
