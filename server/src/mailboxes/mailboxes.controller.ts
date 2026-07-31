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
import { CreateMailboxDto } from './dto/create-mailbox.dto';
import { UpdateMailboxDto } from './dto/update-mailbox.dto';
import { BulkImportDto } from './dto/bulk-import.dto';

@Controller('mailboxes')
@UseGuards(JwtAuthGuard, OrgMemberGuard)
export class MailboxesController {
  constructor(private readonly mailboxesService: MailboxesService) {}

  @Post()
  async create(
    @OrgId() orgId: string,
    @Body() body: CreateMailboxDto,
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
    @Body() body: BulkImportDto,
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
    @Body() body: UpdateMailboxDto,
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
  async testConnection(@OrgId() orgId: string, @Param('id') id: string) {
    return this.mailboxesService.testConnection(orgId, id);
  }

  @Get(':id/health')
  async getHealth(@OrgId() orgId: string, @Param('id') id: string) {
    return this.mailboxesService.getHealth(orgId, id);
  }
}
