import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, MoreThan, Repository } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { assertDisputeWindowOpen, disputeWindowEnd } from './domain/booking-deadlines';
import { PaymentLineKind } from './domain/booking-price';
import { BookingAction, BookingParty, BookingStatus } from './domain/booking-status';
import { BookingPayment } from './entities/booking-payment.entity';
import { Booking, DepositStatus } from './entities/booking.entity';
import { BookingLedger } from './booking-ledger';
import { BookingNotifier } from './booking-notifier';
import { BookingTimers } from './booking-timers';
import { BookingStore } from './booking.store';
import {
  applyBookingRule,
  depositAlreadySettled,
  disputeAlreadyOpen,
  retainedAmountInvalid,
} from './bookings.errors';
import { OpenDisputeDto } from './bookings.dto';
import {
  BookingDisputes,
  CreatedDispute,
  DisputeOpenerRole,
  OpenedDispute,
} from './ports/booking-disputes.port';
import { BookingInspections } from './ports/booking-inspections.port';
import { BookingJob } from './ports/booking-scheduler';

const HOUR_MS = 3_600_000;

export interface DisputeResolution {
  retainedDepositAmount: number;
  /** Remboursement d'une partie de la location au locataire (MFC-11D §4). */
  renterRefundAmount?: number;
  comment?: string | null;
}

export interface OpenedOnBooking {
  booking: Booking;
  dispute: CreatedDispute;
}

/**
 * Côté réservation des litiges (MFC-05H ; dossier : MFC-11 par le port BookingDisputes) : statut
 * DISPUTED, caution gelée (RG-PAY-05), décision appliquée à la caution (D-001) et aux paiements.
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

  async open(
    user: AuthUser,
    id: string,
    dto: OpenDisputeDto,
    client: ClientContext | null = null,
  ): Promise<OpenedOnBooking> {
    const booking = await this.store.getById(id);
    const party = this.store.assertParty(booking, user, [BookingParty.Renter, BookingParty.Owner]);
    if (booking.status === BookingStatus.Completed) {
      applyBookingRule(() =>
        assertDisputeWindowOpen(
          booking.checkedOutAt!,
          this.clock.now(),
          this.settings.get('bookings.disputeWindowHours'),
        ),
      );
      this.assertDepositHeld(booking);
    }
    return this.doOpen({
      booking,
      openedById: user.id,
      openedByRole: party === BookingParty.Renter ? 'RENTER' : 'OWNER',
      source: 'MANUAL',
      category: dto.reason,
      description: dto.description,
      claimedAmount: dto.claimedAmount ?? null,
      client,
    });
  }

  /** Ouverture par l'équipe (MFC-11A §9) : sans délai de contestation, caution encore gelable. */
  async openByStaff(
    actorId: string,
    role: DisputeOpenerRole,
    id: string,
    dto: OpenDisputeDto,
    client: ClientContext | null,
  ): Promise<OpenedOnBooking> {
    const booking = await this.store.getById(id);
    if (booking.status === BookingStatus.Completed) this.assertDepositHeld(booking);
    return this.doOpen({
      booking,
      openedById: actorId,
      openedByRole: role,
      source: 'MANUAL',
      category: dto.reason,
      description: dto.description,
      claimedAmount: dto.claimedAmount ?? null,
      client,
    });
  }

  /** Frais du retour contestés par le locataire (écran 27, D-056) : médiation. */
  async openFromClaim(id: string, actorId: string, description: string): Promise<OpenedOnBooking> {
    return this.doOpen({
      booking: await this.store.getById(id),
      openedById: actorId,
      openedByRole: 'RENTER',
      source: 'RETURN_CLAIM',
      category: 'DAMAGE',
      description,
      claimedAmount: null,
    });
  }

  /**
   * Applique une décision du dossier (MFC-11D §5) une seule fois : le port réserve l'exécution,
   * la caution et les remboursements partent à MFC-06, le dossier passe en paiement.
   */
  async executeDecision(disputeId: string): Promise<boolean> {
    const order = await this.port.claimExecution(disputeId);
    if (!order) return false;
    try {
      const { paymentIds } = await this.applyResolution(order.actorId, order.bookingId, {
        retainedDepositAmount: order.retainedDepositAmount,
        renterRefundAmount: order.renterRefundAmount,
        comment: order.comment,
      });
      await this.port.executed(disputeId, { paymentIds });
      return true;
    } catch (error) {
      await this.port.executed(disputeId, {
        error: error instanceof Error ? error.message : String(error),
      });
      return false;
    }
  }

  async executeDueDecisions(): Promise<number> {
    let executed = 0;
    for (const id of await this.port.dueExecutions()) {
      if (await this.executeDecision(id)) executed += 1;
    }
    return executed;
  }

  private async applyResolution(
    actorId: string | null,
    id: string,
    resolution: DisputeResolution,
  ): Promise<{ booking: Booking; paymentIds: string[] }> {
    const booking = await this.store.getById(id);
    const retained = resolution.retainedDepositAmount;
    const refundAmount = resolution.renterRefundAmount ?? 0;
    const comment = resolution.comment ?? null;
    if (retained > booking.depositAmount) throw retainedAmountInvalid(booking.depositAmount);
    let settlement: BookingPayment | null = null;
    let refund: BookingPayment | null = null;
    const resolved = await this.store.transition({
      booking,
      action: BookingAction.ResolveDispute,
      actorId,
      changes: {
        disputeResolvedAt: this.clock.now(),
        ...(booking.depositAmount > 0 && {
          depositStatus: DepositStatus.SettlementRequested,
          depositRetainedAmount: retained,
        }),
      },
      details: { retainedDepositAmount: retained, renterRefundAmount: refundAmount, comment },
      alongside: async (manager) => {
        if (booking.depositAmount > 0) {
          settlement = await this.ledger.recordDepositSettlement(
            manager,
            booking,
            retained,
            'DISPUTE_DECISION',
          );
        }
        refund = await this.ledger.recordRefund(manager, {
          booking,
          lines: [{ kind: PaymentLineKind.Rental, amount: refundAmount }],
          purpose: 'DISPUTE_DECISION',
        });
      },
    });
    const sentSettlement = settlement as BookingPayment | null;
    const sentRefund = refund as BookingPayment | null;
    if (sentSettlement) {
      await this.ledger.sendDepositSettlement(
        resolved,
        sentSettlement,
        retained,
        'DISPUTE_DECISION',
      );
    }
    if (sentRefund) await this.ledger.sendRefund(resolved, sentRefund, 'DISPUTE_DECISION');
    await this.notifier.disputeResolved(resolved, retained, comment);
    const paymentIds = [sentSettlement, sentRefund].flatMap((payment) =>
      payment ? [payment.id] : [],
    );
    return { booking: resolved, paymentIds };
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

  private assertDepositHeld(booking: Booking): void {
    if (booking.depositStatus && booking.depositStatus !== DepositStatus.Held) {
      throw depositAlreadySettled();
    }
  }

  private async doOpen(dispute: OpenedDispute): Promise<OpenedOnBooking> {
    const { booking } = dispute;
    if (booking.status === BookingStatus.Disputed) throw disputeAlreadyOpen();
    let created: CreatedDispute | null = null;
    const disputed = await this.store.transition({
      booking,
      action: BookingAction.OpenDispute,
      actorId: dispute.openedById,
      changes: { disputeOpenedAt: this.clock.now(), disputeReason: dispute.category },
      details: { reason: dispute.category, description: dispute.description },
      alongside: async (manager) => {
        created = await this.port.opened({ ...dispute, booking }, manager);
      },
    });
    const file = created as unknown as CreatedDispute;
    await this.timers.cancel(booking.id, BookingJob.DepositRelease);
    await this.notifier.disputeOpened(disputed, file);
    return { booking: disputed, dispute: file };
  }
}
