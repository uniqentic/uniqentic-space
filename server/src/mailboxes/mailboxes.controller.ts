import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { OrgMemberGuard } from '../common/guards/org-member.guard';
import { OrgId } from '../common/decorators/org-id.decorator';
import { MailboxesService } from './mailboxes.service';

@Controller('v1/mailboxes')
@UseGuards(JwtAuthGuard, OrgMemberGuard)
export class MailboxesController {
  constructor(private readonly mailboxesService: MailboxesService) {}

  @Post()
  async create(
    @OrgId() orgId: string,
    @Body() body: any,
  ) {
    return this.mailboxesService.create(orgId, body);
  }

  @Get()
  async findAll(@OrgId() orgId: string) {
    return this.mailboxesService.findAll(orgId);
  }

  @Post('bulk-import')
  async bulkImport(
    @OrgId() orgId: string,
    @Body() body: { rows: any[] },
  ) {
    return this.mailboxesService.bulkImport(orgId, body.rows ?? []);
  }

  @Get(':id')
  async findOne(
    @OrgId() orgId: string,
    @Param('id') id: string,
  ) {
    return this.mailboxesService.findOne(orgId, id);
  }

  @Patch(':id')
  async update(
    @OrgId() orgId: string,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.mailboxesService.update(orgId, id, body);
  }

  @Delete(':id')
  async remove(
    @OrgId() orgId: string,
    @Param('id') id: string,
  ) {
    return this.mailboxesService.remove(orgId, id);
  }

  @Post(':id/test')
  async testConnection(@Param('id') id: string) {
    return this.mailboxesService.testConnection(id);
  }

  @Get(':id/health')
  async getHealth(@Param('id') id: string) {
    return this.mailboxesService.getHealth(id);
  }
}
