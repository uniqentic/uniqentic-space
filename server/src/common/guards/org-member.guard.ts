import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OrgMemberGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // Derive orgId from request params/body/query, or fall back to user's own orgId
    const orgId =
      request.params?.orgId ?? request.body?.orgId ?? request.query?.orgId ?? user?.orgId;

    if (!user || !orgId) {
      throw new ForbiddenException('Organization context required');
    }

    const membership = await this.prisma.user.findFirst({
      where: { id: user.id, orgId },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this organization');
    }

    request.orgId = orgId;
    return true;
  }
}
