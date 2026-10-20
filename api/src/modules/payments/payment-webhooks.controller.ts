import {
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { Client, ClientContext, Public } from '../../common/auth/auth-user';
import { PaymentWebhooksService } from './payment-webhooks.service';
import { rawBodyMissing } from './payments.errors';
import { WebhookHeaders } from './providers/payment-provider';

/** Point d'entrée des prestataires : public, authentifié par la signature du corps brut. */
@Controller('payments/webhooks')
export class PaymentWebhooksController {
  constructor(private readonly webhooks: PaymentWebhooksService) {}

  @Post(':provider')
  @Public()
  @HttpCode(HttpStatus.OK)
  async receive(
    @Param('provider') provider: string,
    @Req() request: RawBodyRequest<Request>,
    @Headers() headers: WebhookHeaders,
    @Client() client: ClientContext,
  ) {
    if (!request.rawBody) throw rawBodyMissing();
    const { status } = await this.webhooks.receive(provider, request.rawBody, headers, client);
    return { received: true, status };
  }
}
