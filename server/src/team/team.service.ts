import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { UserRole } from '@prisma/client';

@Injectable()
export class TeamService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List all members of an organization.
   */
  async getMembers(orgId: string) {
    return this.prisma.user.findMany({
      where: { orgId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        avatarUrl: true,
        emailVerified: true,
        lastActiveAt: true,
        createdAt: true,
      },
    });
  }

  /**
   * List all pending (and other status) invitations for an organization.
   */
  async getInvitations(orgId: string) {
    return this.prisma.invitation.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Change a member's role within the organization.
   * Only OWNER and ADMIN can change roles. An OWNER cannot be demoted by anyone else.
   */
  async updateRole(
    orgId: string,
    memberId: string,
    role: UserRole,
    actorId: string,
  ) {
    const member = await this.prisma.user.findFirst({
      where: { id: memberId, orgId },
    });
    if (!member) {
      throw new NotFoundException(`Member "${memberId}" not found in this organization`);
    }

    const actor = await this.prisma.user.findFirst({
      where: { id: actorId, orgId },
    });
    if (!actor) {
      throw new ForbiddenException('You are not a member of this organization');
    }

    // Only OWNER or ADMIN can change roles
    if (actor.role !== 'OWNER' && actor.role !== 'ADMIN') {
      throw new ForbiddenException('Only owners and admins can change member roles');
    }

    // Cannot demote the sole OWNER
    if (member.role === 'OWNER' && role !== 'OWNER') {
      const ownerCount = await this.prisma.user.count({
        where: { orgId, role: 'OWNER' },
      });
      if (ownerCount <= 1) {
        throw new ForbiddenException('Cannot demote the sole organization owner');
      }
    }

    // Non-OWNER admins cannot change OWNER roles
    if (member.role === 'OWNER' && actor.role !== 'OWNER') {
      throw new ForbiddenException('Only an owner can change another owner\'s role');
    }

    return this.prisma.user.update({
      where: { id: memberId },
      data: { role },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });
  }

  /**
   * Remove a member from the organization.
   * Only OWNER and ADMIN can remove members. Cannot remove the sole OWNER.
   */
  async removeMember(orgId: string, memberId: string, actorId: string) {
    const member = await this.prisma.user.findFirst({
      where: { id: memberId, orgId },
    });
    if (!member) {
      throw new NotFoundException(`Member "${memberId}" not found in this organization`);
    }

    const actor = await this.prisma.user.findFirst({
      where: { id: actorId, orgId },
    });
    if (!actor) {
      throw new ForbiddenException('You are not a member of this organization');
    }

    // Only OWNER or ADMIN can remove members
    if (actor.role !== 'OWNER' && actor.role !== 'ADMIN') {
      throw new ForbiddenException('Only owners and admins can remove members');
    }

    // Cannot remove the sole OWNER
    if (member.role === 'OWNER') {
      const ownerCount = await this.prisma.user.count({
        where: { orgId, role: 'OWNER' },
      });
      if (ownerCount <= 1) {
        throw new ForbiddenException('Cannot remove the sole organization owner');
      }
    }

    // Non-OWNER admins cannot remove OWNERs
    if (member.role === 'OWNER' && actor.role !== 'OWNER') {
      throw new ForbiddenException('Only an owner can remove another owner');
    }

    await this.prisma.user.delete({ where: { id: memberId } });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        orgId,
        actorId,
        action: 'member.removed',
        target: memberId,
        details: `Removed member ${member.email}`,
      },
    });

    return { removed: true };
  }

  /**
   * Revoke a pending invitation.
   */
  async revokeInvitation(orgId: string, invitationId: string, actorId: string) {
    const invitation = await this.prisma.invitation.findFirst({
      where: { id: invitationId, orgId },
    });
    if (!invitation) {
      throw new NotFoundException(`Invitation "${invitationId}" not found`);
    }

    if (invitation.status !== 'PENDING') {
      throw new ForbiddenException('Only pending invitations can be revoked');
    }

    const updated = await this.prisma.invitation.update({
      where: { id: invitationId },
      data: { status: 'REVOKED' },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        orgId,
        actorId,
        action: 'invitation.revoked',
        target: invitationId,
        details: `Revoked invitation for ${invitation.email}`,
      },
    });

    return updated;
  }
}
