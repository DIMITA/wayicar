import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { AuthUser, Client, ClientContext, CurrentUser, Roles } from '../../common/auth/auth-user';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { UserRole } from '../users/entities/user.entity';
import { CancelInvoiceDto, ReceiptSearchDto } from './payments.dto';
import { toReceiptView } from './payments.view';
import { ReceiptDocumentsService } from './receipt-documents.service';

/** Documents financiers (MFC-06G §9) : le support cherche et renvoie, l'administrateur annule. */
@Controller('admin/receipts')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminReceiptsController {
  constructor(
    private readonly documents: ReceiptDocumentsService,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  @Get()
  async search(@Query() query: ReceiptSearchDto) {
    const { page = 1, pageSize = 20, ...filters } = query;
    const result = await this.documents.search({ ...filters, page, pageSize });
    return {
      ...result,
      items: result.items.map((item) => ({
        ...toReceiptView(item),
        userId: item.userId,
        status: item.status,
      })),
    };
  }

  @Get('summary')
  summary() {
    return this.documents.summary();
  }

  @Post(':id/send')
  @HttpCode(HttpStatus.OK)
  async send(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Client() client: ClientContext,
  ) {
    const result = await this.documents.send(actor.id, id);
    await this.audit(actor, client, { action: 'RECEIPT_SENT', receiptId: id });
    return result;
  }

  @Post(':id/cancel')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async cancel(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelInvoiceDto,
    @Client() client: ClientContext,
  ) {
    const { creditNote, replacement } = await this.documents.cancel(
      id,
      dto.reason,
      dto.reissue ?? false,
    );
    await this.audit(actor, client, {
      action: 'INVOICE_CANCELLED',
      receiptId: id,
      creditNote: creditNote.number,
      reason: dto.reason,
    });
    return {
      creditNote: toReceiptView(creditNote),
      replacement: replacement && toReceiptView(replacement),
    };
  }

  private audit(actor: AuthUser, client: ClientContext, metadata: Record<string, unknown>) {
    return this.securityEvents.record({
      type: SecurityEventType.PaymentAdminAction,
      userId: null,
      actorId: actor.id,
      client,
      metadata,
    });
  }
}
