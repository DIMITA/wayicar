import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { Booking } from '../bookings/entities/booking.entity';
import { ClaimStatus, DamageStatus, respondToClaim } from './domain/damage';
import { MediaStatus } from './domain/inspection-media';
import { InspectionStatus } from './domain/inspection-signing';
import { InspectionDamage } from './entities/inspection-damage.entity';
import { InspectionMedia } from './entities/inspection-media.entity';
import { Inspection } from './entities/inspection.entity';
import { InspectionReport } from './entities/inspection-report.entity';
import { InspectionJournal, SYSTEM } from './inspection-journal';
import { InspectionNotifier } from './inspection-notifier';
import { applyInspectionRule } from './inspections.errors';

/**
 * Échéance de la réponse du locataire (D-056) : sans réponse, la retenue s'applique. Appliquée à
 * la lecture et quand la réservation veut restituer la caution.
 */
@Injectable()
export class ReturnClaimExpiry {
  private readonly logger = new Logger('ReturnClaims');

  constructor(
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(Inspection) private readonly inspections: Repository<Inspection>,
    @InjectRepository(InspectionMedia) private readonly media: Repository<InspectionMedia>,
    @InjectRepository(InspectionDamage) private readonly damages: Repository<InspectionDamage>,
    private readonly journal: InspectionJournal,
    private readonly notifier: InspectionNotifier,
    private readonly clock: Clock,
  ) {}

  isDue(report: InspectionReport): boolean {
    return (
      report.claimStatus === ClaimStatus.PendingResponse &&
      report.claimDeadline !== null &&
      report.claimDeadline <= this.clock.now()
    );
  }

  async expireIfDue(report: InspectionReport): Promise<InspectionReport> {
    if (!this.isDue(report)) return report;
    const status = applyInspectionRule(() =>
      respondToClaim(report.claimStatus!, 'EXPIRE', this.clock.now(), report.claimDeadline!),
    );
    const claimed = await this.inspections.manager.update(
      InspectionReport,
      { id: report.id, claimStatus: ClaimStatus.PendingResponse },
      { claimStatus: status },
    );
    const expired = { ...report, claimStatus: status } as InspectionReport;
    if (claimed.affected !== 1) return expired;
    await this.journal.record({
      bookingId: report.bookingId,
      type: 'CLAIM_EXPIRED',
      actor: SYSTEM,
      details: { retainedAmount: report.retainedAmount },
    });
    await this.close(report.bookingId);
    await this.reportOutstanding(expired);
    const booking = await this.bookings.findOneBy({ id: report.bookingId });
    if (booking) await this.notifier.feesApplied(booking, expired);
    return expired;
  }

  /** Frais acceptés ou appliqués : dommages du retour confirmés, états des lieux archivés. */
  async close(bookingId: string): Promise<void> {
    await this.damages.update(
      { bookingId, phase: 'CHECK_OUT' },
      { status: DamageStatus.Validated },
    );
    await this.archive(bookingId);
  }

  /** Archivage automatique après validation et clôture (MFC-08F §5). */
  async archive(bookingId: string): Promise<void> {
    const validated = await this.inspections.findBy({
      bookingId,
      status: InspectionStatus.Validated,
    });
    if (!validated.length) return;
    const ids = validated.map((inspection) => inspection.id);
    await this.inspections.update(
      { id: In(ids) },
      { status: InspectionStatus.Archived, archivedAt: this.clock.now() },
    );
    await this.media.update(
      { inspectionId: In(ids), status: MediaStatus.Validated },
      { status: MediaStatus.Archived },
    );
    for (const id of ids) {
      await this.journal.record({ bookingId, inspectionId: id, type: 'ARCHIVED', actor: SYSTEM });
    }
  }

  /** Frais au-delà de la caution : signalés au support, sans encaissement automatique (D-055). */
  async reportOutstanding(report: InspectionReport): Promise<void> {
    if (report.outstandingAmount <= 0) return;
    this.logger.warn(
      `Reste dû de ${report.outstandingAmount} FCFA sur la réservation ${report.bookingId} : à traiter par le support.`,
    );
    await this.journal.record({
      bookingId: report.bookingId,
      type: 'OUTSTANDING_REPORTED',
      actor: SYSTEM,
      details: { outstandingAmount: report.outstandingAmount },
    });
  }
}
