import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, IsNull, LessThanOrEqual, Not, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import {
  BookingPayment,
  BookingPaymentKind,
  BookingPaymentStatus,
} from '../bookings/entities/booking-payment.entity';
import {
  BookingDisputes,
  CreatedDispute,
  DecisionOrder,
  DisputeSweep,
  ExecutionResult,
  OpenedDispute,
} from '../bookings/ports/booking-disputes.port';
import { Contract } from '../contracts/entities/contract.entity';
import { InspectionReport } from '../inspections/entities/inspection-report.entity';
import { Inspection } from '../inspections/entities/inspection.entity';
import { DecisionType, executionDue } from './domain/dispute-decision';
import { EvidenceKind, EvidenceStatus } from './domain/dispute-evidence';
import {
  assertCategory,
  assertClaim,
  assertDescription,
  autoQualify,
  slaDueAt,
} from './domain/dispute-qualification';
import { escalate, isInfoOverdue, isOverdue } from './domain/dispute-sla';
import {
  DECIDED_STATUSES,
  DisputeAction,
  DisputeStatus,
  slaRunning,
} from './domain/dispute-status';
import { applyDisputeRule, disputeAlreadyOpen, disputeDuplicate } from './disputes.errors';
import { Actor, DisputeJournal, SYSTEM } from './dispute-journal';
import { DisputeNotifier } from './dispute-notifier';
import { DisputeStore, newReference } from './dispute.store';
import { DisputeEvidence } from './entities/dispute-evidence.entity';
import { Dispute } from './entities/dispute.entity';

const YEAR_MS = 365 * 24 * 3_600_000;

const PHASE_LABELS: Record<string, string> = {
  CHECK_IN: 'État des lieux de départ',
  CHECK_OUT: 'État des lieux de retour',
};

/** Implémentation du port de la réservation (MFC-05H) par le module Litiges (MFC-11). */
@Injectable()
export class CoreBookingDisputes extends BookingDisputes {
  constructor(
    private readonly store: DisputeStore,
    private readonly journal: DisputeJournal,
    private readonly notifier: DisputeNotifier,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
    private readonly files: PrivateFileStorage,
    @InjectRepository(BookingPayment) private readonly payments: Repository<BookingPayment>,
  ) {
    super();
  }

  /**
   * Création du dossier (MFC-11A §5) : recevabilité, association à la réservation, qualification
   * automatique quand la catégorie le permet, rattachement des pièces de la plateforme.
   */
  async opened(input: OpenedDispute, manager: EntityManager): Promise<CreatedDispute> {
    const { booking } = input;
    const repository = manager.getRepository(Dispute);
    const previous = await repository.findBy({ bookingId: booking.id });
    if (previous.some((dispute) => dispute.status !== DisputeStatus.Closed))
      throw disputeAlreadyOpen();
    if (previous.some((dispute) => dispute.category === input.category)) throw disputeDuplicate();
    const claimedAmount =
      input.source === 'RETURN_CLAIM'
        ? ((await manager.getRepository(InspectionReport).findOneBy({ bookingId: booking.id }))
            ?.totalAmount ?? null)
        : input.claimedAmount;
    const qualification = applyDisputeRule(() => {
      assertCategory(input.category, this.qualificationSettings());
      assertDescription(input.description, {
        min: this.settings.get('disputes.descriptionMinLength'),
        max: this.settings.get('disputes.descriptionMaxLength'),
      });
      assertClaim(claimedAmount, this.settings.get('disputes.maxAmount'));
      return autoQualify(
        { category: input.category, claimedAmount, depositAmount: booking.depositAmount },
        this.qualificationSettings(),
      );
    });
    const now = this.clock.now();
    const dispute = await repository.save(
      repository.create({
        reference: newReference(),
        bookingId: booking.id,
        renterId: booking.renterId,
        ownerId: booking.ownerId,
        vehicleId: booking.vehicleId,
        openedById: input.openedById,
        openedByRole: input.openedByRole,
        source: input.source,
        category: input.category,
        description: input.description.trim(),
        claimedAmount,
        depositAmount: booking.depositAmount,
        ...qualification,
        status: qualification.autoQualified ? DisputeStatus.Open : DisputeStatus.ToQualify,
        qualifiedAt: qualification.autoQualified ? now : null,
        slaDueAt: qualification.autoQualified
          ? slaDueAt(now, qualification.priority, this.settings.get('disputes.slaHours'))
          : null,
      }),
    );
    const actor: Actor = { id: input.openedById, role: input.openedByRole, client: input.client };
    await this.journal.record(
      dispute.id,
      'OPENED',
      actor,
      {
        source: input.source,
        category: input.category,
        claimedAmount,
        ...qualification,
        slaDueAt: dispute.slaDueAt,
      },
      manager,
    );
    await this.linkPlatformEvidence(dispute, manager);
    return { id: dispute.id, reference: dispute.reference };
  }

  async claimExecution(disputeId: string): Promise<DecisionOrder | null> {
    const dispute = await this.store.get(disputeId);
    if (!DECIDED_STATUSES.includes(dispute.status) || this.outcome(dispute) !== 'EXECUTE')
      return null;
    const claimed = await this.store.disputes.update(
      { id: dispute.id, status: dispute.status },
      {
        status: DisputeStatus.PaymentInProgress,
        resumeStatus: dispute.status,
        executionError: null,
      },
    );
    if (claimed.affected !== 1) return null;
    await this.journal.record(dispute.id, 'EXECUTION_STARTED', SYSTEM, {
      from: dispute.status,
      retainedDepositAmount: dispute.retainedDepositAmount,
      renterRefundAmount: dispute.renterRefundAmount,
    });
    return {
      disputeId: dispute.id,
      bookingId: dispute.bookingId,
      actorId: dispute.decidedById,
      retainedDepositAmount: dispute.retainedDepositAmount ?? 0,
      renterRefundAmount: dispute.renterRefundAmount ?? 0,
      comment: dispute.decisionReason ?? '',
    };
  }

  async executed(disputeId: string, result: ExecutionResult): Promise<void> {
    const dispute = await this.store.get(disputeId);
    if ('error' in result) {
      // Échec de paiement (MFC-11D §8) : la décision reste due, le balayage la relance.
      await this.store.disputes.update(
        { id: dispute.id, status: DisputeStatus.PaymentInProgress },
        {
          status: dispute.resumeStatus ?? DisputeStatus.DecisionValidated,
          final: true,
          executionError: result.error,
        },
      );
      await this.journal.record(dispute.id, 'EXECUTION_FAILED', SYSTEM, { error: result.error });
      return;
    }
    await this.store.disputes.update(
      { id: dispute.id },
      { executedAt: this.clock.now(), paymentIds: result.paymentIds, resumeStatus: null },
    );
    await this.journal.record(dispute.id, 'EXECUTED', SYSTEM, { paymentIds: result.paymentIds });
    if ((dispute.outstandingAmount ?? 0) > 0) {
      await this.journal.record(dispute.id, 'OUTSTANDING_REPORTED', SYSTEM, {
        amount: dispute.outstandingAmount,
      });
      await this.notifier.outstanding(dispute);
    }
    await this.closeIfSettled(await this.store.get(disputeId));
  }

  async dueExecutions(): Promise<string[]> {
    const decided = await this.store.disputes.findBy({ status: In([...DECIDED_STATUSES]) });
    return decided
      .filter((dispute) => this.outcome(dispute) === 'EXECUTE')
      .map((dispute) => dispute.id);
  }

  async sweep(): Promise<DisputeSweep> {
    return {
      escalated: await this.escalateOverdue(),
      infoExpired: await this.expireInfoRequests(),
      lapsed: await this.lapseAgreements(),
      closed: await this.closeSettled(),
      anonymized: await this.anonymizeExpired(),
    };
  }

  /** Clôture et archivage dès que les opérations de MFC-06 sont passées (MFC-11E §5). */
  async closeIfSettled(dispute: Dispute): Promise<boolean> {
    if (dispute.status !== DisputeStatus.PaymentInProgress || !dispute.executedAt) return false;
    if (dispute.paymentIds.length) {
      const payments = await this.payments.findBy({ id: In(dispute.paymentIds) });
      if (payments.some((payment) => payment.status !== BookingPaymentStatus.Succeeded))
        return false;
    }
    const now = this.clock.now();
    await this.store.move({
      dispute,
      action: DisputeAction.Close,
      actor: SYSTEM,
      event: 'CLOSED',
      changes: { closedAt: now, archiveStatus: 'ARCHIVED', archivedAt: now },
      alongside: async (manager) => {
        await manager.update(
          DisputeEvidence,
          { disputeId: dispute.id, status: In([EvidenceStatus.Pending, EvidenceStatus.Validated]) },
          { status: EvidenceStatus.Archived },
        );
        await this.journal.record(dispute.id, 'ARCHIVED', SYSTEM, {}, manager);
      },
    });
    return true;
  }

  private outcome(dispute: Dispute) {
    return executionDue({
      type: dispute.decisionType ?? DecisionType.Rejected,
      final: dispute.final,
      renterAccepted: dispute.renterAcceptedAt !== null,
      ownerAccepted: dispute.ownerAcceptedAt !== null,
      deadline: dispute.appealDeadline,
      now: this.clock.now(),
    });
  }

  private qualificationSettings() {
    return {
      categories: this.settings.get('disputes.categories'),
      amountThresholds: this.settings.get('disputes.amountThresholds'),
    };
  }

  /** Contrat signé, états des lieux et paiements de la réservation (MFC-11B §3). */
  private async linkPlatformEvidence(dispute: Dispute, manager: EntityManager): Promise<void> {
    const links: { kind: EvidenceKind; linkedId: string; label: string }[] = [];
    const contract = await manager
      .getRepository(Contract)
      .findOneBy({ bookingId: dispute.bookingId });
    if (contract)
      links.push({
        kind: EvidenceKind.Contract,
        linkedId: contract.id,
        label: 'Contrat de location',
      });
    for (const inspection of await manager
      .getRepository(Inspection)
      .findBy({ bookingId: dispute.bookingId })) {
      links.push({
        kind: EvidenceKind.Inspection,
        linkedId: inspection.id,
        label: PHASE_LABELS[inspection.phase] ?? 'État des lieux',
      });
    }
    const charges = await manager.getRepository(BookingPayment).findBy({
      bookingId: dispute.bookingId,
      kind: BookingPaymentKind.Charge,
      status: BookingPaymentStatus.Succeeded,
    });
    for (const charge of charges) {
      links.push({
        kind: EvidenceKind.Payment,
        linkedId: charge.id,
        label: 'Paiement de la location',
      });
    }
    const repository = manager.getRepository(DisputeEvidence);
    for (const link of links) {
      await repository.save(
        repository.create({
          disputeId: dispute.id,
          ...link,
          source: 'LINKED',
          status: EvidenceStatus.Validated,
          uploaderRole: 'SYSTEM',
        }),
      );
      await this.journal.record(dispute.id, 'EVIDENCE_LINKED', SYSTEM, link, manager);
    }
  }

  private async escalateOverdue(): Promise<number> {
    const now = this.clock.now();
    const overdue = await this.store.disputes.findBy({ slaDueAt: LessThanOrEqual(now) });
    let count = 0;
    for (const dispute of overdue) {
      if (!slaRunning(dispute.status) || !isOverdue(dispute.slaDueAt, now)) continue;
      const next = escalate(
        dispute.escalationLevel,
        now,
        this.settings.get('disputes.escalationHours'),
      );
      const updated = await this.store.disputes.update(
        { id: dispute.id, status: dispute.status, escalationLevel: dispute.escalationLevel },
        { escalationLevel: next.level, slaDueAt: next.slaDueAt, escalatedAt: now },
      );
      if (updated.affected !== 1) continue;
      await this.journal.record(dispute.id, 'ESCALATED', SYSTEM, {
        level: next.level,
        slaDueAt: next.slaDueAt,
      });
      await this.notifier.escalated(await this.store.get(dispute.id));
      count += 1;
    }
    return count;
  }

  /** Compléments sans réponse (MFC-11C §8 « absence de réponse ») : l'instruction reprend. */
  private async expireInfoRequests(): Promise<number> {
    const now = this.clock.now();
    const waiting = await this.store.disputes.findBy({
      status: DisputeStatus.AwaitingInfo,
      infoDueAt: LessThanOrEqual(now),
    });
    let count = 0;
    for (const dispute of waiting) {
      if (!isInfoOverdue(dispute.infoDueAt, now)) continue;
      await this.store.move({
        dispute,
        action: DisputeAction.InfoReceived,
        actor: SYSTEM,
        event: 'INFO_EXPIRED',
        details: { answeredBy: dispute.infoAnsweredBy },
        changes: { infoDueAt: null },
      });
      count += 1;
    }
    return count;
  }

  private async lapseAgreements(): Promise<number> {
    const decided = await this.store.disputes.findBy({
      status: DisputeStatus.DecisionValidated,
      decisionType: DecisionType.Amicable,
    });
    let count = 0;
    for (const dispute of decided) {
      if (this.outcome(dispute) !== 'LAPSE') continue;
      const lapsed = await this.store.move({
        dispute,
        action: DisputeAction.LapseAgreement,
        actor: SYSTEM,
        event: 'AGREEMENT_LAPSED',
        changes: {
          decisionType: null,
          decidedAt: null,
          appealDeadline: null,
          renterAcceptedAt: null,
          ownerAcceptedAt: null,
        },
      });
      await this.notifier.agreementLapsed(lapsed);
      count += 1;
    }
    return count;
  }

  private async closeSettled(): Promise<number> {
    const paying = await this.store.disputes.findBy({
      status: DisputeStatus.PaymentInProgress,
      executedAt: Not(IsNull()),
    });
    let count = 0;
    for (const dispute of paying) if (await this.closeIfSettled(dispute)) count += 1;
    return count;
  }

  /** Fin de conservation (MFC-11E §7 « Anonymisé ») : textes effacés, fichiers supprimés. */
  private async anonymizeExpired(): Promise<number> {
    const limit = new Date(
      this.clock.now().getTime() - this.settings.get('disputes.retentionYears') * YEAR_MS,
    );
    const expired = await this.store.disputes.findBy({
      status: DisputeStatus.Closed,
      closedAt: LessThanOrEqual(limit),
      archiveStatus: Not('ANONYMIZED'),
    });
    for (const dispute of expired) await this.anonymize(dispute);
    return expired.length;
  }

  private async anonymize(dispute: Dispute): Promise<void> {
    const now = this.clock.now();
    await this.store.disputes.manager.transaction(async (manager) => {
      await manager.update(
        Dispute,
        { id: dispute.id },
        {
          archiveStatus: 'ANONYMIZED',
          anonymizedAt: now,
          description: '',
          infoRequest: null,
          suspensionReason: null,
          appealReason: null,
        },
      );
      await manager.query(`UPDATE dispute_messages SET body = '' WHERE "disputeId" = $1`, [
        dispute.id,
      ]);
      await manager.update(
        DisputeEvidence,
        { disputeId: dispute.id, storageKey: Not(IsNull()) },
        { description: null, latitude: null, longitude: null, purgedAt: now },
      );
      await this.journal.record(dispute.id, 'ANONYMIZED', SYSTEM, {}, manager);
    });
    await this.purgeFiles(dispute.id);
  }

  /** Fichiers effacés après la transaction : le stockage n'en fait pas partie. */
  private async purgeFiles(disputeId: string): Promise<void> {
    const files = await this.store.evidence.findBy({ disputeId, storageKey: Not(IsNull()) });
    for (const file of files) await this.files.remove(file.storageKey!);
  }
}
