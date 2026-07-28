import { IsEmail, IsEnum, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

export class InviteDto {
  @ApiProperty({
    description: 'Email address of the user to invite',
    example: 'newmember@example.com',
  })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email: string;

  @ApiProperty({
    description: 'Role to assign to the invited user',
    enum: UserRole,
    example: UserRole.MEMBER,
  })
  @IsEnum(UserRole, { message: 'Role must be one of: OWNER, ADMIN, MEMBER, VIEWER' })
  @IsNotEmpty({ message: 'Role is required' })
  role: UserRole;
}
