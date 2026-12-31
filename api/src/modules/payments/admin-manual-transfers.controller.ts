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
import { ManualTransfer } from './entities/manual-transfer.entity';
import { ManualTransfersService } from './manual-transfers.service';
import { DeclareTransferDto, FailTransferDto, ManualTransferQueryDto } from './payments.dto';
import { PayoutsService } from './payouts.service';
import { ProviderOperation } from './providers/payment-provider';
import { RefundProcessor } from './refund-processor';

const Id = () => Param('id', ParseUUIDPipe);

/**
 * Virements que le prestataire ne sait pas faire par API : versements aux propriétaires,
 * remboursements partiels, restitutions de caution. Deux personnes : l'une paie et déclare la
 * référence, l'autre vérifie et confirme.
 */
@Controller('admin/payments/manual-transfers')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminManualTransfersController {
  constructor(
    private readonly transfers: ManualTransfersService,
    private readonly refunds: RefundProcessor,
    private readonly payouts: PayoutsService,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  @Get()
  list(@Query() query: ManualTransferQueryDto) {
    return this.transfers.list(query.status, query.page ?? 1, query.pageSize ?? 20);
  }

  /** Avec le numéro complet du bénéficiaire. */
  @Get(':id')
  async get(@CurrentUser() actor: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    const transfer = await this.transfers.reveal(id);
    await this.audit(actor, client, 'MANUAL_TRANSFER_VIEWED', id);
    return transfer;
  }

  @Post(':id/declare')
  @HttpCode(HttpStatus.OK)
  async declare(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() dto: DeclareTransferDto,
    @Client() client: ClientContext,
  ) {
    const transfer = await this.transfers.declare(id, actor.id, dto.reference);
    await this.audit(actor, client, 'MANUAL_TRANSFER_DECLARED', id);
    return this.transfers.toView(transfer);
  }

  @Post(':id/confirm')
  @HttpCode(HttpStatus.OK)
  async confirm(@CurrentUser() actor: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    const transfer = await this.transfers.confirm(id, actor.id);
    await this.audit(actor, client, 'MANUAL_TRANSFER_CONFIRMED', id);
    await this.settle(transfer);
    return this.transfers.toView(transfer);
  }

  @Post(':id/reopen')
  @HttpCode(HttpStatus.OK)
  async reopen(@CurrentUser() actor: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    const transfer = await this.transfers.reopen(id);
    await this.audit(actor, client, 'MANUAL_TRANSFER_REOPENED', id);
    return this.transfers.toView(transfer);
  }

  @Post(':id/fail')
  @HttpCode(HttpStatus.OK)
  async fail(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() dto: FailTransferDto,
    @Client() client: ClientContext,
  ) {
    const transfer = await this.transfers.fail(id, dto.reason);
    await this.audit(actor, client, 'MANUAL_TRANSFER_FAILED', id);
    await this.settle(transfer);
    return this.transfers.toView(transfer);
  }

  /** Une panne ici est rattrapée par le balayage. */
  private async settle({ id, operation }: ManualTransfer): Promise<void> {
    if (operation === ProviderOperation.Payout) await this.payouts.sync(id);
    else await this.refunds.syncPart(id);
  }

  private audit(actor: AuthUser, client: ClientContext, action: string, transferId: string) {
    return this.securityEvents.record({
      type: SecurityEventType.PaymentAdminAction,
      userId: null,
      actorId: actor.id,
      client,
      metadata: { action, transferId },
    });
  }
}
