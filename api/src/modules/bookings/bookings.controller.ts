import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseInterceptors,
} from '@nestjs/common';
import { IdempotencyInterceptor } from '../../common/idempotency/idempotency.interceptor';
import {
  AuthUser,
  Client,
  ClientContext,
  CurrentUser,
  Public,
  Roles,
} from '../../common/auth/auth-user';
import { Delegable, FleetPermission } from '../../common/auth/delegation';
import { UserRole } from '../users/entities/user.entity';
import { BookingParty } from './domain/booking-status';
import { Booking } from './entities/booking.entity';
import { BookingCancellationService } from './booking-cancellation.service';
import { BookingChangesService } from './booking-changes.service';
import { BookingCreationService } from './booking-creation.service';
import { BookingDecisionService } from './booking-decision.service';
import { BookingDeliveryService } from './booking-delivery.service';
import { BookingDisputeService } from './booking-dispute.service';
import { BookingQueryService } from './booking-query.service';
import { BookingStore } from './booking.store';
import {
  BookingQuoteDto,
  CancelDto,
  ChangeRequestDto,
  CreateBookingDto,
  BookingDecisionDto,
  OpenDisputeDto,
  PayDto,
  RefuseDto,
} from './bookings.dto';
import { toChangeView, toPaymentView } from './bookings.view';

const Id = () => Param('id', ParseUUIDPipe);
const ChangeId = () => Param('changeId', ParseUUIDPipe);

/** Réservation côté locataire et propriétaire (MFC-05A à E, H). */
@Controller('bookings')
export class BookingsController {
  constructor(
    private readonly creation: BookingCreationService,
    private readonly decisions: BookingDecisionService,
    private readonly cancellations: BookingCancellationService,
    private readonly changes: BookingChangesService,
    private readonly deliveries: BookingDeliveryService,
    private readonly disputes: BookingDisputeService,
    private readonly query: BookingQueryService,
    private readonly store: BookingStore,
  ) {}

  /** Prix détaillé, caution et politique d'annulation avant la demande (MFC-05A §5). */
  @Post('quote')
  @Public()
  @HttpCode(HttpStatus.OK)
  quote(@Body() dto: BookingQuoteDto) {
    return this.creation.quote(dto);
  }

  @Post()
  @Roles(UserRole.Driver)
  @UseInterceptors(IdempotencyInterceptor)
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateBookingDto) {
    return this.query.view(await this.creation.create(user.id, dto), BookingParty.Renter);
  }

  @Get(':id')
  @Delegable(FleetPermission.Bookings)
  detail(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.query.detail(user, id);
  }

  @Get(':id/events')
  @Delegable(FleetPermission.Bookings)
  events(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.query.events(user, id);
  }

  @Post(':id/accept')
  @HttpCode(HttpStatus.OK)
  @Delegable(FleetPermission.Bookings)
  async accept(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: BookingDecisionDto) {
    return this.asOwner(await this.decisions.accept(user, id, dto));
  }

  @Post(':id/refuse')
  @HttpCode(HttpStatus.OK)
  @Delegable(FleetPermission.Bookings)
  async refuse(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: RefuseDto) {
    return this.asOwner(await this.decisions.refuse(user, id, dto));
  }

  /** Lance le paiement attendu (D-002) ; reprend la demande en cours en cas de double envoi. */
  @Post(':id/payment')
  @HttpCode(HttpStatus.OK)
  async pay(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: PayDto) {
    return toPaymentView(await this.decisions.requestPayment(user, id, dto));
  }

  /** Véhicule sur place : propriétaire ou équipe habilitée (WF-35). */
  @Post(':id/delivery/arrived')
  @HttpCode(HttpStatus.OK)
  @Delegable(FleetPermission.Bookings)
  async deliveryArrived(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.forViewer(user, await this.deliveries.announce(user, id));
  }

  @Post(':id/delivery/confirm')
  @HttpCode(HttpStatus.OK)
  async deliveryConfirmed(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.forViewer(user, await this.deliveries.confirm(user, id));
  }

  @Get(':id/cancellation')
  cancellationPreview(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.cancellations.preview(user, id);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  async cancel(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: CancelDto) {
    return this.forViewer(user, await this.cancellations.cancel(user, id, dto));
  }

  @Post(':id/changes')
  async requestChange(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: ChangeRequestDto,
  ) {
    const change = await this.changes.request(user, id, dto);
    return toChangeView(change, await this.partyOf(user, id));
  }

  @Post(':id/changes/:changeId/accept')
  @HttpCode(HttpStatus.OK)
  @Delegable(FleetPermission.Bookings)
  async acceptChange(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @ChangeId() changeId: string,
  ) {
    const change = await this.changes.accept(user, id, changeId);
    return toChangeView(change, await this.partyOf(user, id));
  }

  @Post(':id/changes/:changeId/refuse')
  @HttpCode(HttpStatus.OK)
  @Delegable(FleetPermission.Bookings)
  async refuseChange(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @ChangeId() changeId: string,
  ) {
    const change = await this.changes.refuse(user, id, changeId);
    return toChangeView(change, await this.partyOf(user, id));
  }

  @Post(':id/changes/:changeId/withdraw')
  @HttpCode(HttpStatus.OK)
  async withdrawChange(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @ChangeId() changeId: string,
  ) {
    const change = await this.changes.withdraw(user, id, changeId);
    return toChangeView(change, await this.partyOf(user, id));
  }

  @Post(':id/changes/:changeId/payment')
  @HttpCode(HttpStatus.OK)
  async payChange(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @ChangeId() changeId: string,
    @Body() dto: PayDto,
  ) {
    return toPaymentView(await this.changes.requestPayment(user, id, changeId, dto));
  }

  @Post(':id/disputes')
  @HttpCode(HttpStatus.OK)
  async openDispute(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: OpenDisputeDto,
    @Client() client: ClientContext,
  ) {
    const { booking } = await this.disputes.open(user, id, dto, client);
    return this.forViewer(user, booking);
  }

  private asOwner(booking: Booking) {
    return this.query.view(booking, BookingParty.Owner);
  }

  private forViewer(user: AuthUser, booking: Booking) {
    return this.query.view(
      booking,
      booking.renterId === user.id ? BookingParty.Renter : BookingParty.Owner,
    );
  }

  private async partyOf(user: AuthUser, id: string): Promise<BookingParty> {
    return this.store.viewerOf(await this.store.getById(id), user).party;
  }
}
