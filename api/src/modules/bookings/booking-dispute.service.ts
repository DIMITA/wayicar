import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, MoreThan, Repository } from 'typeorm';
import { AuthUser } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { assertDisputeWindowOpen, disputeWindowEnd } from './domain/booking-deadlines';
import { BookingAction, BookingParty, BookingStatus } from './domain/booking-status';
import { BookingPayment } from './entities/booking-payment.entity';
import { Booking, DepositStatus } from './entities/booking.entity';
import { BookingLedger } from './booking-ledger';
import { BookingNotifier } from './booking-notifier';
import { BookingTimers } from './booking-timers';
import { BookingStore } from './booking.store';
import { applyBookingRule, depositAlreadySettled, retainedAmountInvalid } from './bookings.errors';
import { OpenDisputeDto, ResolveDisputeDto } from './bookings.dto';
import { BookingDisputes } from './ports/booking-disputes.port';
import { BookingInspections } from './ports/booking-inspections.port';
import { BookingJob } from './ports/booking-scheduler';

const HOUR_MS = 3_600_000;

/**
 * Côté réservation des litiges (MFC-05H, phase 2 du cahier ; dossier complet : MFC-11) : statut
 * DISPUTED, caution gelée (RG-PAY-05), décision appliquée à la caution (D-001).
 */
@Injectable()
export class BookingDisputeService {
  constructor(
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    private readonly store: BookingStore,
    private readonly ledger: BookingLedger,
    private readonly port: BookingDisputes,
    private readonly inspections: BookingInspections,
    private readonly notifier: BookingNotifier,
    private readonly timers: BookingTimers,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async open(user: AuthUser, id: string, dto: OpenDisputeDto): Promise<Booking> {
    const booking = await this.store.getById(id);
    this.store.assertParty(booking, user, [BookingParty.Renter, BookingParty.Owner]);
    if (booking.status === BookingStatus.Completed) {
      applyBookingRule(() =>
        assertDisputeWindowOpen(
          booking.checkedOutAt!,
          this.clock.now(),
          this.settings.get('bookings.disputeWindowHours'),
        ),
      );
      if (booking.depositStatus && booking.depositStatus !== DepositStatus.Held) {
        throw depositAlreadySettled();
      }
    }
    return this.doOpen(booking, user.id, dto.reason, dto.description);
  }

  /** Frais du retour contestés par le locataire (écran 27, D-056) : médiation. */
  async openFromClaim(id: string, actorId: string, description: string): Promise<Booking> {
    return this.doOpen(await this.store.getById(id), actorId, 'DAMAGE', description);
  }

  /** Décision rendue (administration aujourd'hui, MFC-11 demain) : retenue sur la caution. */
  async resolve(actorId: string, id: string, dto: ResolveDisputeDto): Promise<Booking> {
    const booking = await this.store.getById(id);
    if (dto.retainedDepositAmount > booking.depositAmount) {
      throw retainedAmountInvalid(booking.depositAmount);
    }
    let settlement: BookingPayment | null = null;
    const resolved = await this.store.transition({
      booking,
      action: BookingAction.ResolveDispute,
      actorId,
      changes: {
        disputeResolvedAt: this.clock.now(),
        ...(booking.depositAmount > 0 && {
          depositStatus: DepositStatus.SettlementRequested,
          depositRetainedAmount: dto.retainedDepositAmount,
        }),
      },
      details: { retainedDepositAmount: dto.retainedDepositAmount, comment: dto.comment ?? null },
      alongside: async (manager) => {
        if (booking.depositAmount > 0) {
          settlement = await this.ledger.recordDepositSettlement(
            manager,
            booking,
            dto.retainedDepositAmount,
            'DISPUTE_DECISION',
          );
        }
      },
    });
    const sent = settlement as BookingPayment | null;
    if (sent) {
      await this.ledger.sendDepositSettlement(
        resolved,
        sent,
        dto.retainedDepositAmount,
        'DISPUTE_DECISION',
      );
    }
    await this.notifier.disputeResolved(resolved, dto.retainedDepositAmount, dto.comment ?? null);
    return resolved;
  }

  /**
   * Restitution après le délai de contestation, sans litige (RG-PAY-04, MFC-06C §6), diminuée des
   * frais du retour acceptés ou restés sans réponse (MFC-08E, D-056). `immediate` : le locataire a
   * accepté les frais, inutile d'attendre la fin du délai.
   */
  async releaseDepositIfDue(id: string, immediate = false): Promise<boolean> {
    const booking = await this.store.getById(id);
    const windowOver =
      booking.checkedOutAt !== null &&
      disputeWindowEnd(booking.checkedOutAt, this.settings.get('bookings.disputeWindowHours')) <=
        this.clock.now();
    const due =
      booking.status === BookingStatus.Completed &&
      booking.depositStatus === DepositStatus.Held &&
      (immediate || windowOver);
    if (!due) return false;
    const decision = await this.inspections.depositDecision(id);
    if (decision.hold) return false;
    const retained = Math.min(decision.retainedAmount, booking.depositAmount);
    const purpose = retained > 0 ? 'RETURN_CLAIM' : 'DEPOSIT_RELEASE';
    let settlement: BookingPayment | null = null;
    await this.store.manager.transaction(async (manager) => {
      const claimed = await manager.update(
        Booking,
        { id, status: BookingStatus.Completed, depositStatus: DepositStatus.Held },
        {
          depositStatus:
            retained > 0 ? DepositStatus.SettlementRequested : DepositStatus.ReleaseRequested,
          depositRetainedAmount: retained,
        },
      );
      if (claimed.affected !== 1) return;
      settlement = await this.ledger.recordDepositSettlement(manager, booking, retained, purpose);
      await this.store.record(
        id,
        {
          type: retained > 0 ? 'DEPOSIT_SETTLEMENT_REQUESTED' : 'DEPOSIT_RELEASE_REQUESTED',
          actorId: null,
          details: { amount: booking.depositAmount - retained, retainedAmount: retained },
        },
        manager,
      );
    });
    const sent = settlement as BookingPayment | null;
    if (!sent) return false;
    await this.ledger.sendDepositSettlement(booking, sent, retained, purpose);
    await this.notifier.depositReleased(booking, retained);
    return true;
  }

  async releaseDueDeposits(): Promise<number> {
    const windowMs = this.settings.get('bookings.disputeWindowHours') * HOUR_MS;
    const due = await this.bookings.findBy({
      status: BookingStatus.Completed,
      depositStatus: DepositStatus.Held,
      depositAmount: MoreThan(0),
      checkedOutAt: LessThanOrEqual(new Date(this.clock.now().getTime() - windowMs)),
    });
    let released = 0;
    for (const booking of due) if (await this.releaseDepositIfDue(booking.id)) released += 1;
    return released;
  }

  private async doOpen(
    booking: Booking,
    actorId: string,
    reason: string,
    description: string | null,
  ): Promise<Booking> {
    const disputed = await this.store.transition({
      booking,
      action: BookingAction.OpenDispute,
      actorId,
      changes: { disputeOpenedAt: this.clock.now(), disputeReason: reason },
      details: { reason, description },
    });
    await this.timers.cancel(booking.id, BookingJob.DepositRelease);
    await this.port.opened({ booking: disputed, openedById: actorId, reason, description });
    await this.notifier.disputeOpened(disputed);
    return disputed;
  }
}
