import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { BookingDisputeService } from '../bookings/booking-dispute.service';
import { Booking } from '../bookings/entities/booking.entity';
import { claimDeadline, ClaimStatus, DamageStatus, respondToClaim } from './domain/damage';
import { compareInspections, InspectionSnapshot } from './domain/inspection-comparison';
import { InspectionRuleError } from './domain/inspection-rule-error';
import { InspectionStatus } from './domain/inspection-signing';
import { averageDailyRate, depositSplit, totalOf } from './domain/return-fees';
import { InspectionMedia } from './entities/inspection-media.entity';
import { ClaimLine, InspectionReport } from './entities/inspection-report.entity';
import { Inspection } from './entities/inspection.entity';
import { Actor, InspectionJournal, SYSTEM } from './inspection-journal';
import { InspectionNotifier } from './inspection-notifier';
import { InspectionStore } from './inspection.store';
import { applyInspectionRule, claimNotFound, reportNotFound } from './inspections.errors';
import { ReturnClaimExpiry } from './return-claim-expiry';

/**
 * Comparaison départ / retour (MFC-08D) et frais du retour (MFC-08E, écrans 26 et 27) : le
 * locataire accepte, conteste (litige, MFC-05H) ou laisse passer le délai (retenue appliquée).
 */
@Injectable()
export class ReturnClaimService {
  constructor(
    private readonly store: InspectionStore,
    private readonly disputes: BookingDisputeService,
    private readonly expiry: ReturnClaimExpiry,
    private readonly journal: InspectionJournal,
    private readonly notifier: InspectionNotifier,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /** Après validation du retour. Sans frais ni dommage chiffré, les deux états sont archivés. */
  async generate(booking: Booking, checkOut: Inspection): Promise<InspectionReport> {
    const existing = await this.store.report(booking.id);
    if (existing) return existing;
    const checkIn = await this.store.get(booking.id, 'CHECK_IN');
    const damages = await this.store.damagesOf(checkOut.id);
    const comparison = compareInspections({
      checkIn: await this.snapshot(checkIn),
      checkOut: await this.snapshot(checkOut),
      requiredZones: this.settings.get('inspections.requiredZones'),
      newDamageIds: damages.map((damage) => damage.id),
      booking: {
        endAt: booking.endAt,
        includedKm: booking.quote.includedKm,
        extraKmPrice: booking.quote.extraKmPrice,
        dailyRate: averageDailyRate(booking.quote),
      },
      settings: {
        mileageToleranceKm: this.settings.get('inspections.mileageToleranceKm'),
        fuelToleranceQuarters: this.settings.get('inspections.fuelToleranceQuarters'),
        fuelFeePerQuarter: this.settings.get('inspections.fuelFeePerQuarter'),
        lateReturnGraceMinutes: this.settings.get('bookings.lateReturnGraceMinutes'),
        lateReturnHourlyPercent: this.settings.get('inspections.lateReturnHourlyPercent'),
      },
    });
    const lines: ClaimLine[] = [
      ...comparison.fees.filter((fee) => fee.amount > 0),
      ...damages
        .filter((damage) => (damage.estimatedAmount ?? 0) > 0)
        .map((damage) => ({
          kind: 'DAMAGE' as const,
          damageId: damage.id,
          amount: damage.estimatedAmount!,
        })),
    ];
    const total = totalOf(lines);
    const split = depositSplit({ depositAmount: booking.depositAmount, totalFees: total });
    const claimed = total > 0;
    const report = await this.store.reports.save(
      this.store.reports.create({
        bookingId: booking.id,
        status: comparison.status,
        items: comparison.items,
        lines,
        totalAmount: total,
        depositAmount: booking.depositAmount,
        retainedAmount: split.retained,
        refundedAmount: split.refunded,
        outstandingAmount: split.outstanding,
        claimStatus: claimed ? ClaimStatus.PendingResponse : null,
        claimDeadline: claimed
          ? claimDeadline(
              booking.checkedOutAt ?? this.clock.now(),
              this.settings.get('inspections.claimResponseHours'),
            )
          : null,
        sha256: createHash('sha256')
          .update(JSON.stringify([comparison.items, lines, split]))
          .digest('hex'),
      }),
    );
    await this.store.damages.update(
      { inspectionId: checkOut.id },
      { status: claimed ? DamageStatus.ToAnalyse : DamageStatus.Validated },
    );
    await this.journal.record({
      bookingId: booking.id,
      type: 'REPORT_GENERATED',
      actor: SYSTEM,
      details: { status: report.status, totalAmount: total, sha256: report.sha256 },
    });
    if (claimed) await this.notifier.feesToReview(booking, report);
    else await this.expiry.archive(booking.id);
    return report;
  }

  /** Rapport à jour : l'échéance de la réponse s'applique à la lecture. */
  async current(bookingId: string): Promise<InspectionReport> {
    const report = await this.store.report(bookingId);
    if (!report) throw reportNotFound();
    return this.expiry.expireIfDue(report);
  }

  async accept(booking: Booking, actor: Actor): Promise<InspectionReport> {
    const report = await this.respond(booking, actor, 'ACCEPT', null);
    await this.expiry.close(booking.id);
    await this.expiry.reportOutstanding(report);
    await this.notifier.feesAccepted(booking, report);
    await this.disputes.releaseDepositIfDue(booking.id, true);
    return report;
  }

  async contest(booking: Booking, actor: Actor, reason: string): Promise<InspectionReport> {
    const report = await this.respond(booking, actor, 'CONTEST', reason);
    await this.store.damages.update(
      { bookingId: booking.id, phase: 'CHECK_OUT' },
      { status: DamageStatus.Contested },
    );
    await this.store.inspections.update(
      { bookingId: booking.id, phase: 'CHECK_OUT' },
      { status: InspectionStatus.Disputed },
    );
    await this.disputes.openFromClaim(booking.id, actor.id!, reason);
    await this.notifier.feesContested(booking);
    return report;
  }

  private async respond(
    booking: Booking,
    actor: Actor,
    response: 'ACCEPT' | 'CONTEST',
    reason: string | null,
  ): Promise<InspectionReport> {
    const report = await this.current(booking.id);
    if (!report.claimStatus) throw claimNotFound();
    const status = applyInspectionRule(() =>
      respondToClaim(report.claimStatus!, response, this.clock.now(), report.claimDeadline!),
    );
    const updated = await this.store.reports.update(
      { id: report.id, claimStatus: ClaimStatus.PendingResponse },
      {
        claimStatus: status,
        respondedAt: this.clock.now(),
        respondedById: actor.id,
        contestReason: reason,
      },
    );
    if (updated.affected !== 1) {
      applyInspectionRule(() => {
        throw new InspectionRuleError('CLAIM_NOT_PENDING');
      });
    }
    await this.journal.record({
      bookingId: booking.id,
      type: response === 'ACCEPT' ? 'CLAIM_ACCEPTED' : 'CLAIM_CONTESTED',
      actor,
      details: { totalAmount: report.totalAmount, reason },
    });
    return (await this.store.report(booking.id))!;
  }

  private async snapshot(inspection: Inspection): Promise<InspectionSnapshot> {
    const media: InspectionMedia[] = await this.store.liveMedia(inspection.id);
    return {
      mileageKm: inspection.mileageKm!,
      fuelLevel: inspection.fuelLevel!,
      photographedZones: this.store.photographedZones(media),
      accessories: inspection.accessories,
      signedAt: inspection.firstSignedAt ?? inspection.validatedAt!,
    };
  }
}
