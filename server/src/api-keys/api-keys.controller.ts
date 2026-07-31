import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { OrgMemberGuard } from '../common/guards/org-member.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { OrgId } from '../common/decorators/org-id.decorator';
import { ApiKeysService } from './api-keys.service';
import { CreateApiKeyDto } from './dto/create-api-key.dto';

@Controller('api-keys')
@UseGuards(JwtAuthGuard, OrgMemberGuard)
export class ApiKeysController {
  constructor(private readonly apiKeysService: ApiKeysService) {}

  @Post()
  async create(
    @OrgId() orgId: string,
    @CurrentUser() user: any,
    @Body() body: CreateApiKeyDto,
  ) {
    return this.apiKeysService.create(orgId, user.id, body.name, body.scopes);
  }

  @Get()
  async findAll(@OrgId() orgId: string) {
    return this.apiKeysService.findAll(orgId);
  }

  @Delete(':id')
  async revoke(
    @OrgId() orgId: string,
    @Param('id') keyId: string,
    @CurrentUser() user: any,
  ) {
    return this.apiKeysService.revoke(orgId, keyId, user.id);
  }
}
