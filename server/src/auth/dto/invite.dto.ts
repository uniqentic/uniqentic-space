import { IsEmail, IsEnum, IsNotEmpty } from 'class-validator';
import { UserRole } from '@prisma/client';

export class InviteDto {
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email: string;

  @IsEnum(UserRole, { message: 'Role must be one of: OWNER, ADMIN, MEMBER, VIEWER' })
  @IsNotEmpty({ message: 'Role is required' })
  role: UserRole;
}
