import {
  Body,
  Controller,
  Delete,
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
import { PayoutStatus } from './domain/payout';
import { PaymentAdminService } from './payment-admin.service';
import { PaymentHistoryService } from './payment-history.service';
import { PaymentJobRunner } from './payment-jobs';
import {
  AdminPayoutQueryDto,
  AdminTransactionQueryDto,
  ExceptionalRefundDto,
  RefundDecisionDto,
  RefundRequestQueryDto,
  PayoutHoldDto,
  RunPayoutDto,
} from './payments.dto';
import { toPayoutView, toRefundView } from './payments.view';
import { PayoutsService } from './payouts.service';
import { RefundProcessor } from './refund-processor';

const Id = (name: string) => Param(name, ParseUUIDPipe);

/**
 * Back-office paiement (MFC-06 §8, MFC-06D §9, MFC-06E §9, MFC-06F §9). Support : consultation,
 * remboursement exceptionnel, versement manuel. Administration : régularisations, retenues,
 * annulation. Chaque action est journalisée (PAYMENT_ADMIN_ACTION).
 */
@Controller('admin/payments')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminPaymentsController {
  constructor(
    private readonly history: PaymentHistoryService,
    private readonly admin: PaymentAdminService,
    private readonly refunds: RefundProcessor,
    private readonly payouts: PayoutsService,
    private readonly jobs: PaymentJobRunner,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  @Get('transactions')
  transactions(@Query() query: AdminTransactionQueryDto) {
    return this.history.adminList(query);
  }

  @Get('bookings/:bookingId')
  bookingSummary(@CurrentUser() actor: AuthUser, @Id('bookingId') bookingId: string) {
    return this.admin.summary(actor, bookingId);
  }

  @Post('bookings/:bookingId/refunds')
  async exceptionalRefund(
    @CurrentUser() actor: AuthUser,
    @Id('bookingId') bookingId: string,
    @Body() dto: ExceptionalRefundDto,
    @Client() client: ClientContext,
  ) {
    const result = await this.admin.requestRefund(actor.id, bookingId, dto);
    await this.audit(actor, client, {
      action: result.refund ? 'EXCEPTIONAL_REFUND' : 'EXCEPTIONAL_REFUND_REQUESTED',
      bookingId,
      requestId: result.request.id,
      amount: dto.rentalAmount + (dto.serviceFeeAmount ?? 0),
      reason: dto.reason,
    });
    return result;
  }

  /** Remboursements exceptionnels en attente d'une seconde personne (WF-32). */
  @Get('refund-requests')
  refundRequests(@Query() query: RefundRequestQueryDto) {
    return this.admin.refundRequests(query.status, query.page ?? 1, query.pageSize ?? 20);
  }

  @Post('refund-requests/:requestId/approve')
  @HttpCode(HttpStatus.OK)
  async approveRefund(
    @CurrentUser() actor: AuthUser,
    @Id('requestId') requestId: string,
    @Body() dto: RefundDecisionDto,
    @Client() client: ClientContext,
  ) {
    const result = await this.admin.approveRefund(actor.id, requestId, dto.comment);
    await this.audit(actor, client, {
      action: 'EXCEPTIONAL_REFUND',
      requestId,
      refundId: result.refund.id,
      amount: result.refund.amount,
    });
    return result;
  }

  @Post('refund-requests/:requestId/reject')
  @HttpCode(HttpStatus.OK)
  async rejectRefund(
    @CurrentUser() actor: AuthUser,
    @Id('requestId') requestId: string,
    @Body() dto: RefundDecisionDto,
    @Client() client: ClientContext,
  ) {
    const request = await this.admin.rejectRefund(actor.id, requestId, dto.comment);
    await this.audit(actor, client, { action: 'EXCEPTIONAL_REFUND_REJECTED', requestId });
    return { request };
  }

  @Post('refunds/:refundId/retry')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async retryRefund(
    @CurrentUser() actor: AuthUser,
    @Id('refundId') refundId: string,
    @Client() client: ClientContext,
  ) {
    const refund = await this.refunds.retry(refundId);
    await this.audit(actor, client, { action: 'RETRY_REFUND', refundId });
    return toRefundView(refund);
  }

  @Post('charges/:transactionId/cancel')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async cancelCharge(
    @CurrentUser() actor: AuthUser,
    @Id('transactionId') transactionId: string,
    @Client() client: ClientContext,
  ) {
    const charge = await this.admin.cancelCharge(transactionId);
    await this.audit(actor, client, { action: 'CANCEL_CHARGE', transactionId });
    return charge;
  }

  /** Revérifie l'opération auprès du prestataire (webhook perdu, client inquiet). */
  @Post('charges/:transactionId/verify')
  @HttpCode(HttpStatus.OK)
  verifyCharge(@Id('transactionId') transactionId: string) {
    return this.admin.verifyCharge(transactionId);
  }

  @Get('payouts')
  async listPayouts(@Query() query: AdminPayoutQueryDto) {
    const result = await this.payouts.list(
      {
        ...(query.ownerId && { ownerId: query.ownerId }),
        ...(query.status && { status: query.status as PayoutStatus }),
      },
      query.page ?? 1,
      query.pageSize ?? 20,
    );
    return { ...result, items: result.items.map(toPayoutView) };
  }

  /** Versement manuel (MFC-06E §9) : relance aussi après un échec. */
  @Post('payouts/run')
  @HttpCode(HttpStatus.OK)
  async runPayout(
    @CurrentUser() actor: AuthUser,
    @Body() dto: RunPayoutDto,
    @Client() client: ClientContext,
  ) {
    const payout = await this.payouts.runOwner(dto.ownerId, actor.id);
    await this.audit(actor, client, {
      action: 'RUN_PAYOUT',
      ownerId: dto.ownerId,
      payoutId: payout?.id ?? null,
    });
    return { payout: payout ? toPayoutView(payout) : null };
  }

  @Post('bookings/:bookingId/payout-hold')
  @Roles(UserRole.Admin)
  async hold(
    @CurrentUser() actor: AuthUser,
    @Id('bookingId') bookingId: string,
    @Body() dto: PayoutHoldDto,
    @Client() client: ClientContext,
  ) {
    const hold = await this.payouts.hold(actor.id, bookingId, dto.reason);
    await this.audit(actor, client, { action: 'PAYOUT_HOLD', bookingId, reason: dto.reason });
    return hold;
  }

  @Delete('bookings/:bookingId/payout-hold')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.NO_CONTENT)
  async release(
    @CurrentUser() actor: AuthUser,
    @Id('bookingId') bookingId: string,
    @Client() client: ClientContext,
  ) {
    await this.payouts.release(bookingId);
    await this.audit(actor, client, { action: 'PAYOUT_HOLD_RELEASED', bookingId });
  }

  /** Balayage immédiat (BullMQ le fait toutes les 5 min). */
  @Post('maintenance/sweep')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  sweep() {
    return this.jobs.sweep();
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
