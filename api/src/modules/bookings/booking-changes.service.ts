import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, EntityManager, In, Repository } from 'typeorm';
import { AuthUser } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { VehicleCalendarService } from '../vehicles/vehicle-calendar.service';
import { VehiclePricingService } from '../vehicles/vehicle-pricing.service';
import { CompanyBookings } from '../companies/company-bookings';
import { VehicleStore } from '../vehicles/vehicle.store';
import { isUniqueViolation } from '../vehicles/vehicles.errors';
import { availabilityExcluding, conflictReasons } from './domain/booking-availability';
import {
  ChangeKind,
  changeSettlement,
  ChangeStatus,
  classifyChange,
  OPEN_CHANGE_STATUSES,
} from './domain/booking-change';
import { hoursBetween, ownerResponseDeadline, paymentDeadline } from './domain/booking-deadlines';
import { BookingPrice, bookingPrice, PaymentLine, PaymentLineKind } from './domain/booking-price';
import { BookingParty, BookingStatus } from './domain/booking-status';
import { refundPercentFor } from './domain/cancellation';
import { BookingChange } from './entities/booking-change.entity';
import { BookingPayment } from './entities/booking-payment.entity';
import { Booking } from './entities/booking.entity';
import { freezeQuote, companyRequest } from './booking-creation.service';
import { BookingExpiry } from './booking-expiry';
import { BookingLedger } from './booking-ledger';
import { BookingNotifier } from './booking-notifier';
import { BookingTimers } from './booking-timers';
import { BookingStore } from './booking.store';
import {
  actionForbidden,
  applyBookingRule,
  changeAlreadyPending,
  changeNotFound,
  ownerChangeForbidden,
  paymentNotExpected,
  vehicleUnavailable,
} from './bookings.errors';
import { ChangeRequestDto } from './bookings.dto';
import { priceOf } from './bookings.view';
import { BookingContracts } from './ports/booking-contracts.port';
import { PayerInput } from './ports/booking-payments.port';
import { BookingJob, BookingScheduler } from './ports/booking-scheduler';

const otherParty = (party: BookingParty) =>
  party === BookingParty.Renter ? BookingParty.Owner : BookingParty.Renter;

/** Lignes du supplément : écarts de location et de frais quand ils sont tous deux positifs. */
function supplementLines(
  previous: BookingPrice,
  next: BookingPrice,
  charge: number,
): PaymentLine[] {
  const rental = next.subtotal - previous.subtotal;
  const fee = next.serviceFeeAmount - previous.serviceFeeAmount;
  if (rental < 0 || fee < 0) return [{ kind: PaymentLineKind.Rental, amount: charge }];
  return [
    { kind: PaymentLineKind.Rental, amount: rental },
    { kind: PaymentLineKind.ServiceFee, amount: fee },
  ].filter((line) => line.kind === PaymentLineKind.Rental || line.amount > 0);
}

/**
 * Modification et prolongation (MFC-05C, WF-20, RG-BOOK-05). La demande d'une partie est validée
 * par l'autre ; une demande du locataire sur un véhicule en réservation instantanée est validée
 * d'office. Un supplément doit être payé avant que la réservation ne change.
 */
@Injectable()
export class BookingChangesService {
  constructor(
    @InjectRepository(BookingChange) private readonly changes: Repository<BookingChange>,
    private readonly store: BookingStore,
    private readonly expiry: BookingExpiry,
    private readonly ledger: BookingLedger,
    private readonly vehicles: VehicleStore,
    private readonly calendar: VehicleCalendarService,
    private readonly pricing: VehiclePricingService,
    private readonly companies: CompanyBookings,
    private readonly contracts: BookingContracts,
    private readonly notifier: BookingNotifier,
    private readonly scheduler: BookingScheduler,
    private readonly timers: BookingTimers,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async request(user: AuthUser, bookingId: string, dto: ChangeRequestDto): Promise<BookingChange> {
    const booking = await this.expiry.refresh(await this.store.getById(bookingId));
    const party = this.store.assertParty(booking, user, [BookingParty.Renter, BookingParty.Owner]);
    await this.sweep(booking.id);
    const now = this.clock.now();
    const requested = {
      startAt: dto.startAt ? new Date(dto.startAt) : booking.startAt,
      endAt: dto.endAt ? new Date(dto.endAt) : booking.endAt,
      options: dto.options ? [...new Set(dto.options)] : booking.options,
    };
    const kind = applyBookingRule(() =>
      classifyChange({
        status: booking.status,
        current: booking,
        requested,
        now,
        minHoursBeforeStart: this.settings.get('bookings.modificationMinHoursBeforeStart'),
        minLeadMinutes: this.settings.get('bookings.minLeadMinutes'),
      }),
    );
    if (party === BookingParty.Owner && kind !== ChangeKind.Extension) throw ownerChangeForbidden();

    const vehicle = await this.vehicles.getById(booking.vehicleId);
    const quote = await this.pricing.priceFor(
      vehicle,
      requested.startAt,
      requested.endAt,
      requested.options,
      {
        deliveryFee: booking.delivery?.fee,
        bookedAt: booking.createdAt,
        promoCode: booking.quote.promoCode,
      },
    );
    const price = applyBookingRule(() =>
      bookingPrice({
        quote,
        depositAmount: booking.depositAmount,
        commissionPercent: booking.commissionPercent,
        renterServiceFeePercent: booking.renterServiceFeePercent,
      }),
    );
    if (booking.companyId) {
      const { companyId } = booking;
      await this.store.manager.transaction((manager) =>
        this.companies.assertAllowed(manager, {
          companyId,
          userId: booking.renterId,
          request: companyRequest(price, quote, vehicle),
          at: booking.createdAt,
          bookingId: booking.id,
        }),
      );
    }
    const refundPercent = refundPercentFor(
      booking.cancellationTiers,
      hoursBetween(now, booking.startAt),
    );
    const settlement = changeSettlement(priceOf(booking), price, refundPercent);
    const availability = availabilityExcluding(
      await this.calendar.checkAvailability(booking.vehicleId, requested.startAt, requested.endAt),
      booking.id,
    );
    if (!availability.available) throw vehicleUnavailable(availability.reasons);

    const approved = party === BookingParty.Renter && vehicle.instantBooking;
    const change = await this.insert(booking, {
      kind,
      status:
        approved && settlement.chargeAmount > 0
          ? ChangeStatus.PendingPayment
          : ChangeStatus.PendingApproval,
      requestedById: user.id,
      requestedBy: party,
      ...requested,
      previousStartAt: booking.startAt,
      previousEndAt: booking.endAt,
      previousOptions: booking.options,
      price,
      quote: freezeQuote(quote, vehicle),
      ...settlement,
      message: dto.message ?? null,
      responseDeadline: approved ? null : this.responseDeadline(booking, now),
      paymentDeadline:
        approved && settlement.chargeAmount > 0 ? this.paymentDeadline(booking, now) : null,
      decidedAt: approved ? now : null,
      decidedById: approved ? user.id : null,
    });
    if (approved && change.chargeAmount === 0) return this.apply(change.id);
    await this.scheduleDeadline(change);
    if (approved) await this.notifier.changePaymentRequired(booking, change);
    else {
      const recipient = party === BookingParty.Renter ? booking.ownerId : booking.renterId;
      await this.notifier.changeRequested(booking, change, recipient);
    }
    return change;
  }

  async accept(user: AuthUser, bookingId: string, changeId: string): Promise<BookingChange> {
    const { booking, change } = await this.loadForDecision(user, bookingId, changeId);
    return this.doAccept(booking, change, user.id);
  }

  async refuse(user: AuthUser, bookingId: string, changeId: string): Promise<BookingChange> {
    const { change } = await this.loadForDecision(user, bookingId, changeId);
    return this.doRefuse(change, user.id);
  }

  /**
   * Retrait par son auteur (MFC-05C : « une demande se retire et se refait ») : la période tenue
   * est libérée, le paiement du complément en cours est annulé. Un complément confirmé ensuite
   * par le prestataire est remboursé (apply : demande devenue sans objet).
   */
  async withdraw(user: AuthUser, bookingId: string, changeId: string): Promise<BookingChange> {
    const booking = await this.store.getById(bookingId);
    const party = this.store.assertParty(booking, user, [BookingParty.Renter, BookingParty.Owner]);
    const change = await this.open(bookingId, changeId);
    if (change.requestedBy !== party) throw actionForbidden();
    const closed = await this.store.manager.transaction((manager) =>
      this.close(manager, change, ChangeStatus.Cancelled, { reason: 'WITHDRAWN' }, user.id),
    );
    if (!closed) throw changeNotFound();
    await this.scheduler.cancel(BookingJob.ChangeDeadline, change.id);
    await this.ledger.cancelPending(bookingId, change.id);
    const recipient = party === BookingParty.Renter ? booking.ownerId : booking.renterId;
    await this.notifier.changeWithdrawn(booking, recipient);
    return this.changes.findOneByOrFail({ id: change.id });
  }

  /** « Forcer une mise à jour » (MFC-05C §9) : administration. */
  async forceDecision(actorId: string, bookingId: string, changeId: string, accept: boolean) {
    const booking = await this.store.getById(bookingId);
    const change = await this.open(bookingId, changeId);
    return accept ? this.doAccept(booking, change, actorId) : this.doRefuse(change, actorId);
  }

  async requestPayment(
    user: AuthUser,
    bookingId: string,
    changeId: string,
    payer: PayerInput,
  ): Promise<BookingPayment> {
    const booking = await this.store.getById(bookingId);
    this.store.assertParty(booking, user, [BookingParty.Renter]);
    const change = await this.open(bookingId, changeId);
    if (change.status !== ChangeStatus.PendingPayment) throw paymentNotExpected();
    const payment = await this.ledger.charge({
      booking,
      amount: change.chargeAmount,
      lines: supplementLines(priceOf(booking), change.price, change.chargeAmount),
      purpose: 'CHANGE',
      changeId: change.id,
      expiresAt: change.paymentDeadline!,
      payer,
    });
    await this.store.record(booking.id, {
      type: 'CHANGE_PAYMENT_REQUESTED',
      actorId: user.id,
      details: { changeId, paymentId: payment.id, amount: payment.amount },
    });
    return payment;
  }

  listFor(bookingId: string): Promise<BookingChange[]> {
    return this.changes.find({ where: { bookingId }, order: { createdAt: 'DESC' } });
  }

  /**
   * Applique la modification acceptée et payée : sous verrou du véhicule, la nouvelle période est
   * revérifiée ; la contrainte d'exclusion protège les autres réservations. Un supplément payé
   * pour une modification devenue sans objet (expirée, annulée, période prise) est remboursé.
   */
  async apply(changeId: string, paidBy?: BookingPayment): Promise<BookingChange> {
    const result = await this.store.manager.transaction(async (manager) => {
      const change = await this.lockChange(manager, changeId);
      if (!OPEN_CHANGE_STATUSES.includes(change.status)) {
        if (!paidBy) return { applied: false, closed: false };
        const booking = await this.store.getById(change.bookingId, manager);
        const refund = await this.ledger.recordRefund(manager, {
          booking,
          lines: paidBy.lines,
          purpose: 'CHANGE_NOT_APPLIED',
          changeId,
        });
        return { applied: false, closed: false, booking, refund };
      }
      const booking = await this.store.getById(change.bookingId, manager);
      await this.vehicles.lock(manager, booking.vehicleId);
      const conflicts = (await this.calendar.conflicts(manager, booking.vehicleId, change)).filter(
        (entry) => entry.id !== booking.id,
      );
      const bookingOpen = [BookingStatus.Confirmed, BookingStatus.InProgress].includes(
        booking.status,
      );
      if (conflicts.length || !bookingOpen) {
        await this.close(manager, change, ChangeStatus.Cancelled, {
          reason: bookingOpen ? conflictReasons(conflicts) : booking.status,
        });
        const refund = paidBy
          ? await this.ledger.recordRefund(manager, {
              booking,
              lines: paidBy.lines,
              purpose: 'CHANGE_NOT_APPLIED',
              changeId,
            })
          : null;
        return { applied: false, closed: true, booking, refund };
      }
      await manager.update(
        Booking,
        { id: booking.id },
        {
          startAt: change.startAt,
          endAt: change.endAt,
          options: change.options,
          rentalAmount: change.price.rentalAmount,
          optionsAmount: change.price.optionsAmount,
          subtotal: change.price.subtotal,
          serviceFeeAmount: change.price.serviceFeeAmount,
          totalAmount: change.price.totalAmount,
          commissionAmount: change.price.commissionAmount,
          ownerPayoutAmount: change.price.ownerPayoutAmount,
          quote: change.quote,
        },
      );
      await this.close(manager, change, ChangeStatus.Applied, {
        startAt: change.startAt,
        endAt: change.endAt,
        difference: change.difference,
      });
      const refund =
        change.refundAmount > 0
          ? await this.ledger.recordRefund(manager, {
              booking,
              lines: [{ kind: PaymentLineKind.Rental, amount: change.refundAmount }],
              purpose: 'CHANGE',
              changeId,
            })
          : null;
      return { applied: true, closed: true, booking, refund };
    });
    const updated = await this.changes.findOneByOrFail({ id: changeId });
    if (!result.booking) return updated;
    const booking = await this.store.getById(result.booking.id);
    if (result.refund) {
      await this.ledger.sendRefund(booking, result.refund, result.refund.purpose);
      await this.notifier.refund(booking, result.refund.amount, false);
    }
    await this.scheduler.cancel(BookingJob.ChangeDeadline, changeId);
    if (!result.applied) {
      if (result.closed) await this.notifier.changeExpired(booking);
      return updated;
    }
    await this.contracts.onAmended(booking);
    await this.timers.scheduleRental(booking);
    await this.notifier.changeApplied(booking);
    return updated;
  }

  /** Clôt les demandes ouvertes d'une réservation annulée, dans sa transaction. */
  async cancelOpen(manager: EntityManager, bookingId: string): Promise<string[]> {
    const open = await manager.findBy(BookingChange, {
      bookingId,
      status: In([...OPEN_CHANGE_STATUSES]),
    });
    for (const change of open) await this.close(manager, change, ChangeStatus.Cancelled, {});
    return open.map((change) => change.id);
  }

  /** Expire les demandes échues, d'une réservation ou de toutes (balayage). */
  async sweep(bookingId?: string): Promise<number> {
    const now = this.clock.now();
    const query = this.changes
      .createQueryBuilder('change')
      .where(
        new Brackets((where) =>
          where
            .where('change.status = :approval AND change.responseDeadline <= :now')
            .orWhere('change.status = :payment AND change.paymentDeadline <= :now'),
        ),
      )
      .setParameters({
        approval: ChangeStatus.PendingApproval,
        payment: ChangeStatus.PendingPayment,
        now,
      });
    if (bookingId) query.andWhere('change.bookingId = :bookingId', { bookingId });
    const due = await query.getMany();
    for (const change of due) await this.expire(change);
    return due.length;
  }

  async expireIfDue(changeId: string): Promise<void> {
    const change = await this.changes.findOneBy({ id: changeId });
    if (change) await this.sweep(change.bookingId);
  }

  private async expire(change: BookingChange): Promise<void> {
    const closed = await this.store.manager.transaction((manager) =>
      this.close(manager, change, ChangeStatus.Expired, {}),
    );
    if (!closed) return;
    await this.ledger.cancelPending(change.bookingId, change.id);
    await this.notifier.changeExpired(await this.store.getById(change.bookingId));
  }

  private async doAccept(booking: Booking, change: BookingChange, actorId: string) {
    const now = this.clock.now();
    if (change.chargeAmount === 0) {
      await this.decide(change, ChangeStatus.PendingApproval, actorId, {});
      return this.apply(change.id);
    }
    const accepted = await this.decide(change, ChangeStatus.PendingPayment, actorId, {
      paymentDeadline: this.paymentDeadline(booking, now),
    });
    await this.scheduleDeadline(accepted);
    await this.notifier.changeDecided(booking, accepted, true);
    await this.notifier.changePaymentRequired(booking, accepted);
    return accepted;
  }

  private async doRefuse(change: BookingChange, actorId: string) {
    const refused = await this.decide(change, ChangeStatus.Refused, actorId, {});
    await this.scheduler.cancel(BookingJob.ChangeDeadline, change.id);
    await this.notifier.changeDecided(await this.store.getById(change.bookingId), refused, false);
    return refused;
  }

  private async decide(
    change: BookingChange,
    status: ChangeStatus,
    actorId: string,
    extra: Partial<BookingChange>,
  ): Promise<BookingChange> {
    const now = this.clock.now();
    const result = await this.changes.update(
      { id: change.id, status: ChangeStatus.PendingApproval },
      { status, decidedAt: now, decidedById: actorId, ...extra },
    );
    if (result.affected !== 1) throw changeNotFound();
    await this.store.record(change.bookingId, {
      type: status === ChangeStatus.Refused ? 'CHANGE_REFUSED' : 'CHANGE_ACCEPTED',
      actorId,
      details: { changeId: change.id },
    });
    return this.changes.findOneByOrFail({ id: change.id });
  }

  private async close(
    manager: EntityManager,
    change: BookingChange,
    status: ChangeStatus,
    details: Record<string, unknown>,
    actorId: string | null = null,
  ): Promise<boolean> {
    const result = await manager.update(
      BookingChange,
      { id: change.id, status: In([...OPEN_CHANGE_STATUSES]) },
      { status, ...(status === ChangeStatus.Applied && { appliedAt: this.clock.now() }) },
    );
    if (result.affected !== 1) return false;
    await this.store.record(
      change.bookingId,
      { type: `CHANGE_${status}`, actorId, details: { changeId: change.id, ...details } },
      manager,
    );
    return true;
  }

  private async insert(booking: Booking, values: Partial<BookingChange>): Promise<BookingChange> {
    try {
      return await this.store.manager.transaction(async (manager) => {
        await this.vehicles.lock(manager, booking.vehicleId);
        const period = { startAt: values.startAt!, endAt: values.endAt! };
        const conflicts = (
          await this.calendar.conflicts(manager, booking.vehicleId, period)
        ).filter((entry) => entry.id !== booking.id);
        if (conflicts.length) throw vehicleUnavailable(conflictReasons(conflicts));
        const change = await manager.save(
          manager.create(BookingChange, { bookingId: booking.id, ...values }),
        );
        await this.store.record(
          booking.id,
          {
            type: 'CHANGE_REQUESTED',
            actorId: values.requestedById ?? null,
            details: {
              changeId: change.id,
              kind: change.kind,
              startAt: change.startAt,
              endAt: change.endAt,
              difference: change.difference,
            },
          },
          manager,
        );
        return change;
      });
    } catch (error) {
      if (isUniqueViolation(error, 'uq_booking_changes_open')) throw changeAlreadyPending();
      throw error;
    }
  }

  private async loadForDecision(user: AuthUser, bookingId: string, changeId: string) {
    const booking = await this.store.getById(bookingId);
    const party = this.store.assertParty(booking, user, [BookingParty.Renter, BookingParty.Owner]);
    const change = await this.open(bookingId, changeId);
    if (
      change.status !== ChangeStatus.PendingApproval ||
      party !== otherParty(change.requestedBy)
    ) {
      throw actionForbidden();
    }
    return { booking, change };
  }

  private async open(bookingId: string, changeId: string): Promise<BookingChange> {
    await this.sweep(bookingId);
    const change = await this.changes.findOneBy({ id: changeId, bookingId });
    if (!change || !OPEN_CHANGE_STATUSES.includes(change.status)) throw changeNotFound();
    return change;
  }

  private lockChange(manager: EntityManager, id: string): Promise<BookingChange> {
    return manager
      .getRepository(BookingChange)
      .createQueryBuilder('change')
      .setLock('pessimistic_write')
      .where('change.id = :id', { id })
      .getOneOrFail();
  }

  /** Avant le départ, la décision doit tomber avant celui-ci ; pendant la location, avant le retour. */
  private limitOf(booking: Booking): Date {
    return booking.status === BookingStatus.InProgress ? booking.endAt : booking.startAt;
  }

  private responseDeadline(booking: Booking, now: Date): Date {
    return ownerResponseDeadline(
      now,
      this.limitOf(booking),
      this.settings.get('bookings.ownerResponseHours'),
    );
  }

  private paymentDeadline(booking: Booking, now: Date): Date {
    return paymentDeadline(
      now,
      this.limitOf(booking),
      this.settings.get('bookings.paymentDeadlineMinutes'),
    );
  }

  private async scheduleDeadline(change: BookingChange): Promise<void> {
    const runAt =
      change.status === ChangeStatus.PendingPayment
        ? change.paymentDeadline
        : change.responseDeadline;
    if (runAt)
      await this.scheduler.schedule({ job: BookingJob.ChangeDeadline, targetId: change.id, runAt });
  }
}
