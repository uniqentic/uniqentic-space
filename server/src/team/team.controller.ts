import {
  Controller,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { OrgMemberGuard } from '../common/guards/org-member.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { OrgId } from '../common/decorators/org-id.decorator';
import { TeamService } from './team.service';
import { UpdateRoleDto } from './dto/update-role.dto';

@Controller('team')
@UseGuards(JwtAuthGuard, OrgMemberGuard)
export class TeamController {
  constructor(private readonly teamService: TeamService) {}

  @Get('members')
  async getMembers(@OrgId() orgId: string) {
    return this.teamService.getMembers(orgId);
  }

  @Get('invitations')
  async getInvitations(@OrgId() orgId: string) {
    return this.teamService.getInvitations(orgId);
  }

  @Patch('members/:id/role')
  async updateRole(
    @OrgId() orgId: string,
    @Param('id') memberId: string,
    @Body() body: UpdateRoleDto,
    @CurrentUser() user: any,
  ) {
    return this.teamService.updateRole(orgId, memberId, body.role, user.id);
  }

  @Delete('members/:id')
  async removeMember(
    @OrgId() orgId: string,
    @Param('id') memberId: string,
    @CurrentUser() user: any,
  ) {
    return this.teamService.removeMember(orgId, memberId, user.id);
  }

  @Patch('invitations/:id/revoke')
  async revokeInvitation(
    @OrgId() orgId: string,
    @Param('id') invitationId: string,
    @CurrentUser() user: any,
  ) {
    return this.teamService.revokeInvitation(orgId, invitationId, user.id);
  }
}
