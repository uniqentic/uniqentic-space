import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@prisma/client';

export const ROLES_KEY = 'roles';

/**
 * Decorator that sets the required roles for a route handler or controller.
 * Used in conjunction with RolesGuard to enforce role-based access control.
 *
 * @example
 * @Roles(UserRole.OWNER, UserRole.ADMIN)
 * @UseGuards(JwtAuthGuard, RolesGuard)
 * @Post('invite')
 * async inviteUser() { ... }
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
