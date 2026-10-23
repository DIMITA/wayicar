import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { formatXof } from '../../common/money/xof';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate as T } from '../../notifications/templates';
import { formatDateTime } from '../bookings/booking-notifier';
import { Booking } from '../bookings/entities/booking.entity';
import { UserRole } from '../users/entities/user.entity';
import { timezoneOf } from '../vehicles/domain/vehicle-details';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { DecisionType } from './domain/dispute-decision';
import { DisputeStore } from './dispute.store';
import type { Dispute, DisputeParty } from './entities/dispute.entity';

export const DECISION_LABELS: Record<DecisionType, string> = {
  [DecisionType.Rejected]: 'litige rejeté',
  [DecisionType.Amicable]: 'accord amiable',
  [DecisionType.PartialRetention]: 'retenue partielle de la caution',
  [DecisionType.FullRetention]: 'retenue totale de la caution',
  [DecisionType.Refund]: 'remboursement au locataire',
  [DecisionType.Compensation]: 'indemnisation du propriétaire',
};

const EXCERPT_LENGTH = 120;

/** Notifications des parties à chaque étape importante (MFC-11 §9) et alertes de l'équipe. */
@Injectable()
export class DisputeNotifier {
  constructor(
    private readonly notifications: NotificationService,
    private readonly store: DisputeStore,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
  ) {}

  async assigned(dispute: Dispute): Promise<void> {
    await this.parties(
      dispute,
      T.DisputeAssigned,
      { deadline: await this.date(dispute, dispute.slaDueAt) },
      `dispute-assigned:${dispute.id}:${dispute.assigneeId}`,
    );
  }

  async infoRequested(dispute: Dispute, targets: DisputeParty[]): Promise<void> {
    const params = {
      message: dispute.infoRequest ?? '',
      deadline: await this.date(dispute, dispute.infoDueAt),
    };
    for (const party of targets)
      await this.send(this.userOf(dispute, party), T.DisputeInfoRequested, dispute, params);
  }

  async message(
    dispute: Dispute,
    authorId: string | null,
    body: string,
    recipients: string[],
  ): Promise<void> {
    const excerpt = body.length > EXCERPT_LENGTH ? `${body.slice(0, EXCERPT_LENGTH - 1)}…` : body;
    const author =
      authorId && (await this.store.isStaffUser(authorId))
        ? 'L’équipe Wayicar'
        : await this.store.firstName(authorId);
    for (const userId of recipients) {
      await this.send(userId, T.DisputeMessage, dispute, { author, excerpt });
    }
  }

  async mediation(dispute: Dispute): Promise<void> {
    await this.parties(dispute, T.DisputeMediation, {});
  }

  async decided(dispute: Dispute): Promise<void> {
    await this.parties(
      dispute,
      T.DisputeDecided,
      {
        decision: DECISION_LABELS[dispute.decisionType!],
        reason: dispute.decisionReason ?? '',
        deadline: await this.date(dispute, dispute.appealDeadline),
      },
      `dispute-decided:${dispute.id}:${dispute.decidedAt?.toISOString()}`,
    );
  }

  async appealDecided(dispute: Dispute): Promise<void> {
    await this.parties(dispute, T.DisputeAppealDecided, {
      decision: DECISION_LABELS[dispute.decisionType!],
      reason: dispute.decisionReason ?? '',
    });
  }

  async agreementLapsed(dispute: Dispute): Promise<void> {
    await this.parties(dispute, T.DisputeAgreementLapsed, {});
  }

  async escalated(dispute: Dispute): Promise<void> {
    const recipients = new Set(await this.store.staffIds([UserRole.Admin]));
    if (dispute.assigneeId) recipients.add(dispute.assigneeId);
    for (const userId of recipients) {
      await this.send(
        userId,
        T.DisputeEscalated,
        dispute,
        { priority: dispute.priority, level: String(dispute.escalationLevel) },
        `dispute-escalated:${dispute.id}:${dispute.escalationLevel}:${userId}`,
      );
    }
  }

  async outstanding(dispute: Dispute): Promise<void> {
    for (const userId of await this.store.staffIds([UserRole.Support, UserRole.Admin])) {
      await this.send(
        userId,
        T.DisputeOutstanding,
        dispute,
        { amount: formatXof(dispute.outstandingAmount ?? 0) },
        `dispute-outstanding:${dispute.id}:${userId}`,
      );
    }
  }

  private userOf(dispute: Dispute, party: DisputeParty): string {
    return party === 'RENTER' ? dispute.renterId : dispute.ownerId;
  }

  private async parties(
    dispute: Dispute,
    template: T,
    extra: Record<string, string>,
    eventKey?: string,
  ): Promise<void> {
    for (const party of ['RENTER', 'OWNER'] as const) {
      const userId = this.userOf(dispute, party);
      await this.send(userId, template, dispute, extra, eventKey && `${eventKey}:${party}`);
    }
  }

  private async send(
    userId: string,
    template: T,
    dispute: Dispute,
    extra: Record<string, string>,
    eventKey?: string,
  ): Promise<void> {
    const booking = await this.bookings.findOneBy({ id: dispute.bookingId });
    await this.notifications.notify({
      userId,
      template,
      eventKey,
      link: { type: 'DISPUTE', id: dispute.id },
      params: { case: dispute.reference, reference: booking?.reference ?? '', ...extra },
    });
  }

  private async date(dispute: Dispute, date: Date | null): Promise<string> {
    if (!date) return '';
    const vehicle = await this.vehicles.findOneBy({ id: dispute.vehicleId });
    return formatDateTime(date, timezoneOf(vehicle?.countryCode ?? null));
  }
}
