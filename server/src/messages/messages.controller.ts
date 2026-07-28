import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { OrgMemberGuard } from '../common/guards/org-member.guard';
import { OrgId } from '../common/decorators/org-id.decorator';
import { MessagesService } from './messages.service';

@Controller('v1')
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  /**
   * List messages for a specific mailbox folder.
   */
  @Get('mailboxes/:mailboxId/messages')
  async findAll(
    @OrgId() orgId: string,
    @Param('mailboxId') mailboxId: string,
    @Query('folder') folder: string = 'INBOX',
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.messagesService.findAll(
      mailboxId,
      folder,
      cursor,
      limit ? parseInt(limit, 10) : 50,
    );
  }

  /**
   * Get a single message with full body.
   */
  @Get('messages/:id')
  async findOne(@Param('id') id: string) {
    return this.messagesService.findOne(id);
  }

  /**
   * Search messages across the organization.
   */
  @Get('messages/search')
  @UseGuards(OrgMemberGuard)
  async search(
    @OrgId() orgId: string,
    @Query('q') query: string,
    @Query('mailboxId') mailboxId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.messagesService.search(orgId, query, mailboxId, dateFrom, dateTo);
  }

  /**
   * Send an email via the specified mailbox.
   */
  @Post('messages/send')
  async send(
    @Body()
    body: {
      mailboxId: string;
      to: string[];
      cc?: string[];
      bcc?: string[];
      subject: string;
      body: string;
      attachments?: Array<{
        filename: string;
        content: string;
        contentType: string;
      }>;
    },
  ) {
    return this.messagesService.send(body);
  }

  /**
   * Move a message to a different folder.
   */
  @Post('messages/:id/move')
  async move(
    @Param('id') id: string,
    @Body() body: { targetFolder: string },
  ) {
    return this.messagesService.move(id, body.targetFolder);
  }

  /**
   * Mark a message as read or unread.
   */
  @Post('messages/:id/mark')
  async mark(
    @Param('id') id: string,
    @Body() body: { isRead: boolean },
  ) {
    return this.messagesService.mark(id, body.isRead);
  }

  /**
   * Delete a message.
   */
  @Delete('messages/:id')
  async remove(@Param('id') id: string) {
    return this.messagesService.remove(id);
  }
}
