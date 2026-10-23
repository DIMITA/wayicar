import { Body, Controller, Headers, HttpCode, Post } from '@nestjs/common';
import { Public } from '../common/auth/auth-user';
import { NotificationReceiptsService } from './notification-receipts.service';
import { ReceiptDto } from './notifications.dto';

/** Accusés de réception des fournisseurs SMS, e-mail et push (MFC-09F §5). */
@Controller('webhooks/notifications')
export class NotificationWebhooksController {
  constructor(private readonly receipts: NotificationReceiptsService) {}

  @Post('receipts')
  @Public()
  @HttpCode(202)
  receive(@Headers('x-webhook-secret') secret: string | undefined, @Body() dto: ReceiptDto) {
    this.receipts.authenticate(secret);
    return this.receipts.record(dto);
  }
}
