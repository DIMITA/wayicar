import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthUser, Client, ClientContext, CurrentUser, Roles } from '../../common/auth/auth-user';
import { IdempotencyInterceptor } from '../../common/idempotency/idempotency.interceptor';
import { DEFAULT_SETTINGS } from '../../settings/settings.service';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { UserRole } from '../users/entities/user.entity';
import { ConversationAssistant } from './conversation-assistant.service';
import { ConversationsService, toMessageView } from './conversations.service';
import { MessageReportStatus } from './entities/messaging.entity';
import { MessageModerationService } from './message-moderation.service';
import { MessagesService } from './messages.service';
import {
  ConversationQueryDto,
  ConversationSettingsDto,
  MessageReasonDto,
  MessagingPreferencesDto,
  ReportDecisionDto,
  ReportQueryDto,
  SendMessageDto,
  ThreadQueryDto,
} from './messaging.dto';
import { staffAccessForbidden } from './messaging.errors';
import { Feature } from '../../settings/feature.guard';

/** Marge au-dessus de la limite métier, pour laisser le service répondre en français. */
const ATTACHMENT_LIMIT = { fileSize: DEFAULT_SETTINGS['messaging.attachmentMaxBytes'] * 2 };
const Id = () => Param('id', ParseUUIDPipe);
const MessageId = () => Param('messageId', ParseUUIDPipe);

@Controller()
export class MessagingController {
  constructor(
    private readonly messages: MessagesService,
    private readonly conversations: ConversationsService,
    private readonly assistant: ConversationAssistant,
  ) {}

  @Get('me/conversations')
  list(@CurrentUser() user: AuthUser, @Query() query: ConversationQueryDto) {
    return this.conversations.list(user.id, query);
  }

  @Get('me/messaging-preferences')
  preferences(@CurrentUser() user: AuthUser) {
    return this.messages.preferencesOf(user.id);
  }

  @Put('me/messaging-preferences')
  setPreferences(@CurrentUser() user: AuthUser, @Body() dto: MessagingPreferencesDto) {
    return this.messages.setPreferences(user.id, dto);
  }

  @Get('bookings/:id/messages')
  thread(@CurrentUser() user: AuthUser, @Id() id: string, @Query() query: ThreadQueryDto) {
    return this.conversations.thread(user.id, id, query.before, query.limit);
  }

  @Post('bookings/:id/messages')
  @Feature('features.messaging')
  @UseInterceptors(FileInterceptor('file', { limits: ATTACHMENT_LIMIT }), IdempotencyInterceptor)
  async send(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() { body, durationMs }: SendMessageDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    const message = await this.messages.send(user.id, id, body, file?.buffer, durationMs);
    return { ...toMessageView(message), isMine: true, reported: false };
  }

  @Post('bookings/:id/messages/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  read(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.messages.markRead(user.id, id);
  }

  @Get('bookings/:id/messages/:messageId/file')
  @Header('Cache-Control', 'private, no-store')
  async file(@CurrentUser() user: AuthUser, @Id() id: string, @MessageId() messageId: string) {
    const { content, mime } = await this.messages.file(user.id, id, messageId);
    return new StreamableFile(content, { type: mime });
  }

  @Post('bookings/:id/messages/:messageId/translation')
  @HttpCode(HttpStatus.OK)
  @Feature('features.assistant')
  translate(@CurrentUser() user: AuthUser, @Id() id: string, @MessageId() messageId: string) {
    return this.assistant.translate(user.id, id, messageId);
  }

  @Post('bookings/:id/conversation/summary')
  @HttpCode(HttpStatus.OK)
  @Feature('features.assistant')
  summarize(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.assistant.summarize(user.id, id);
  }

  @Post('bookings/:id/messages/:messageId/report')
  @HttpCode(HttpStatus.NO_CONTENT)
  report(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @MessageId() messageId: string,
    @Body() { reason }: MessageReasonDto,
  ) {
    return this.messages.report(user.id, id, messageId, reason);
  }

  @Patch('bookings/:id/conversation')
  @HttpCode(HttpStatus.NO_CONTENT)
  arrange(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: ConversationSettingsDto) {
    return this.messages.arrange(user.id, id, dto);
  }

  @Post('bookings/:id/conversation/block')
  @HttpCode(HttpStatus.NO_CONTENT)
  block(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.messages.block(user.id, id);
  }

  @Delete('bookings/:id/conversation/block')
  @HttpCode(HttpStatus.NO_CONTENT)
  unblock(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.messages.unblock(user.id, id);
  }

  @Get('bookings/:id/conversation/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="conversation.csv"')
  export(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.conversations.exportCsv(user.id, id);
  }
}

@Controller('admin')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminMessagingController {
  constructor(
    private readonly moderation: MessageModerationService,
    private readonly conversations: ConversationsService,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  @Get('message-reports')
  reports(
    @Query() { status = MessageReportStatus.Pending, page = 1, pageSize = 20 }: ReportQueryDto,
  ) {
    return this.moderation.list(status, page, pageSize);
  }

  @Post('message-reports/:id/decision')
  @HttpCode(HttpStatus.OK)
  async decide(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() { uphold, reason }: ReportDecisionDto,
    @Client() client: ClientContext,
  ) {
    const report = await this.moderation.decide(actor.id, id, uphold, reason);
    await this.audit(actor, client, { action: 'MESSAGE_REPORT_DECISION', reportId: id, uphold });
    return report;
  }

  @Get('bookings/:id/conversation')
  async conversation(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Client() client: ClientContext,
  ) {
    if (!(await this.conversations.staffMayRead(id))) throw staffAccessForbidden();
    await this.audit(actor, client, { action: 'CONVERSATION_VIEWED', bookingId: id });
    return this.conversations.staffThread(id);
  }

  private audit(actor: AuthUser, client: ClientContext, metadata: Record<string, unknown>) {
    return this.securityEvents.record({
      type: SecurityEventType.ConversationStaffAccess,
      userId: null,
      actorId: actor.id,
      client,
      metadata,
    });
  }
}
