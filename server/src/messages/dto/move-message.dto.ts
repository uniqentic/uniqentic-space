import { IsString, MinLength } from 'class-validator';

export class MoveMessageDto {
  @IsString()
  @MinLength(1)
  targetFolder!: string;
}
