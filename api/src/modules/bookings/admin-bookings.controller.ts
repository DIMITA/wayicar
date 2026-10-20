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
import { ConfigService } from '@nestjs/config';
import { AuthUser, Client, ClientContext, CurrentUser, Roles } from '../../common/auth/auth-user';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { UserRole } from '../users/entities/user.entity';
import { BookingParty } from './domain/booking-status';
import { Booking } from './entities/booking.entity';
import { BookingCancellationService } from './booking-cancellation.service';
import { BookingChangesService } from './booking-changes.service';
import { BookingDecisionService } from './booking-decision.service';
import { BookingDisputeService } from './booking-dispute.service';
import { BookingJobRunner } from './booking-jobs';
import { BookingPaymentEvents } from './booking-payment-events.service';
import { BookingQueryService } from './booking-query.service';
import { fakePaymentsDisabled } from './bookings.errors';
import {
  AdminBookingListQueryDto,
  AdminCancelDto,
  DecisionDto,
  RefuseDto,
  ResolveDisputeDto,
  SimulatedFailureDto,
} from './bookings.dto';
import { toChangeView } from './bookings.view';

const Id = () => Param('id', ParseUUIDPipe);
const ChangeId = () => Param('changeId', ParseUUIDPipe);
const PaymentId = () => Param('paymentId', ParseUUIDPipe);

/**
 * Back-office réservations. Support : consultation de tous les historiques (MFC-05G §9) et
 * décision de litige (MFC-05H §9). Administration : décisions forcées, annulation avec dérogation.
 */
@Controller('admin/bookings')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminBookingsController {
  constructor(
    private readonly query: BookingQueryService,
    private readonly decisions: BookingDecisionService,
    private readonly cancellations: BookingCancellationService,
    private readonly changes: BookingChangesService,
    private readonly disputes: BookingDisputeService,
    private readonly payments: BookingPaymentEvents,
    private readonly jobs: BookingJobRunner,
    private readonly securityEvents: SecurityEventsService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  list(@Query() query: AdminBookingListQueryDto) {
    return this.query.adminList(query);
  }

  /** Rattrapage manuel des échéances (le balayage BullMQ le fait périodiquement). */
  @Post('maintenance/sweep')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  sweep() {
    return this.jobs.sweep();
  }

  @Get(':id')
  detail(@Id() id: string) {
    return this.query.adminDetail(id);
  }

  @Get(':id/events')
  events(@Id() id: string) {
    return this.query.adminEvents(id);
  }

  @Post(':id/accept')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async accept(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() dto: DecisionDto,
    @Client() client: ClientContext,
  ) {
    const result = await this.decisions.forceAccept(actor.id, id, dto);
    await this.audit(actor, client, { action: 'FORCE_ACCEPT', bookingId: id });
    return this.adminView(result);
  }

  @Post(':id/refuse')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async refuse(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() dto: RefuseDto,
    @Client() client: ClientContext,
  ) {
    const result = await this.decisions.forceRefuse(actor.id, id, dto);
    await this.audit(actor, client, { action: 'FORCE_REFUSE', bookingId: id });
    return this.adminView(result);
  }

  @Post(':id/cancel')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async cancel(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() dto: AdminCancelDto,
    @Client() client: ClientContext,
  ) {
    const result = await this.cancellations.forceCancel(actor.id, id, dto);
    await this.audit(actor, client, {
      action: 'CANCEL',
      bookingId: id,
      forceMajeure: dto.forceMajeure ?? false,
      refundPercent: dto.refundPercent ?? null,
    });
    return this.adminView(result);
  }

  @Post(':id/changes/:changeId/accept')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async acceptChange(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @ChangeId() changeId: string,
    @Client() client: ClientContext,
  ) {
    const result = await this.changes.forceDecision(actor.id, id, changeId, true);
    await this.audit(actor, client, { action: 'FORCE_CHANGE_ACCEPT', bookingId: id, changeId });
    return toChangeView(result, BookingParty.Admin);
  }

  @Post(':id/changes/:changeId/refuse')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async refuseChange(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @ChangeId() changeId: string,
    @Client() client: ClientContext,
  ) {
    const result = await this.changes.forceDecision(actor.id, id, changeId, false);
    await this.audit(actor, client, { action: 'FORCE_CHANGE_REFUSE', bookingId: id, changeId });
    return toChangeView(result, BookingParty.Admin);
  }

  /** Décision de litige : support et administration (MFC-05H §9, MFC-11 §7). */
  @Post(':id/dispute/resolve')
  @HttpCode(HttpStatus.OK)
  async resolveDispute(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() dto: ResolveDisputeDto,
    @Client() client: ClientContext,
  ) {
    const result = await this.disputes.resolve(actor.id, id, dto);
    await this.audit(actor, client, {
      action: 'RESOLVE_DISPUTE',
      bookingId: id,
      retainedDepositAmount: dto.retainedDepositAmount,
    });
    return this.adminView(result);
  }

  /**
   * Paiements simulés (PAYMENTS_PROVIDER=fake, jamais en production) : remplace le retour vérifié
   * du prestataire en attendant MFC-06.
   */
  @Post('payments/:paymentId/simulate-success')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async simulateSuccess(
    @CurrentUser() actor: AuthUser,
    @PaymentId() paymentId: string,
    @Client() client: ClientContext,
  ) {
    await this.assertFakePayments(actor, client, paymentId, 'SUCCESS');
    return { outcome: await this.payments.markPaid(paymentId) };
  }

  @Post('payments/:paymentId/simulate-failure')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async simulateFailure(
    @CurrentUser() actor: AuthUser,
    @PaymentId() paymentId: string,
    @Body() dto: SimulatedFailureDto,
    @Client() client: ClientContext,
  ) {
    await this.assertFakePayments(actor, client, paymentId, 'FAILURE');
    await this.payments.markFailed(paymentId, dto.reason ?? 'SIMULATED_FAILURE');
    return { outcome: 'FAILED' };
  }

  @Post('payments/:paymentId/simulate-settlement')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async simulateSettlement(
    @CurrentUser() actor: AuthUser,
    @PaymentId() paymentId: string,
    @Client() client: ClientContext,
  ) {
    await this.assertFakePayments(actor, client, paymentId, 'SETTLEMENT');
    await this.payments.markSettled(paymentId);
    return { outcome: 'SETTLED' };
  }

  private adminView(booking: Booking) {
    return this.query.view(booking, BookingParty.Admin);
  }

  private async assertFakePayments(
    actor: AuthUser,
    client: ClientContext,
    paymentId: string,
    result: string,
  ): Promise<void> {
    const fake =
      this.config.get<string>('PAYMENTS_PROVIDER') === 'fake' &&
      this.config.get<string>('NODE_ENV') !== 'production';
    if (!fake) throw fakePaymentsDisabled();
    await this.securityEvents.record({
      type: SecurityEventType.PaymentSimulated,
      userId: null,
      actorId: actor.id,
      client,
      metadata: { paymentId, result },
    });
  }

  private audit(actor: AuthUser, client: ClientContext, metadata: Record<string, unknown>) {
    return this.securityEvents.record({
      type: SecurityEventType.BookingAdminAction,
      userId: null,
      actorId: actor.id,
      client,
      metadata,
    });
  }
}
