import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { BookingDisputeService } from '../bookings/booking-dispute.service';
import { summarize } from '../bookings/booking-ledger';
import { BookingPayment } from '../bookings/entities/booking-payment.entity';
import {
  assertAppealReviewer,
  assertFourEyes,
  assertReason,
  DecisionType,
  settle,
  Settlement,
} from './domain/dispute-decision';
import { assertCategory, priorityOf, slaDueAt } from './domain/dispute-qualification';
import { resumeSla, suspendSla } from './domain/dispute-sla';
import { DisputeAction, DisputeStatus } from './domain/dispute-status';
import { isAdminUser, staffActor } from './dispute-access';
import { DisputeJournal } from './dispute-journal';
import { DisputeNotifier } from './dispute-notifier';
import { DisputeStore } from './dispute.store';
import { adminOnly, alreadyAssigned, applyDisputeRule, assigneeInvalid } from './disputes.errors';
import {
  AppealDecisionDto,
  AssignDto,
  QualifyDto,
  DisputeReasonDto,
  RecommendDto,
  RequestInfoDto,
} from './disputes.dto';
import { Dispute, DisputeParty } from './entities/dispute.entity';

const HOUR_MS = 3_600_000;

const CLEARED_DECISION: Partial<Dispute> = {
  decisionType: null,
  ownerCompensation: null,
  retainedDepositAmount: null,
  outstandingAmount: null,
  renterRefundAmount: null,
  decisionReason: null,
  decidedById: null,
  decidedAt: null,
  appealDeadline: null,
  renterAcceptedAt: null,
  ownerAcceptedAt: null,
};

/**
 * Qualification, instruction, médiation et décision par l'équipe (MFC-11A §9, MFC-11C, MFC-11D).
 * « Médiateur » est tenu par le support (D-085).
 */
@Injectable()
export class DisputeInstructionService {
  constructor(
    private readonly store: DisputeStore,
    private readonly journal: DisputeJournal,
    private readonly notifier: DisputeNotifier,
    private readonly bookingDisputes: BookingDisputeService,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
    @InjectRepository(BookingPayment) private readonly payments: Repository<BookingPayment>,
  ) {}

  /** Qualification manuelle ou requalification, tracée avant/après (MFC-11A §10). */
  async qualify(
    user: AuthUser,
    id: string,
    dto: QualifyDto,
    client: ClientContext | null,
  ): Promise<Dispute> {
    const dispute = await this.store.get(id);
    const category = dto.category ?? dispute.category;
    applyDisputeRule(() =>
      assertCategory(category, {
        categories: this.settings.get('disputes.categories'),
        amountThresholds: this.settings.get('disputes.amountThresholds'),
      }),
    );
    const severity = dto.severity ?? dispute.severity;
    const exceedsDeposit = (dispute.claimedAmount ?? 0) > dispute.depositAmount;
    const priority = dto.priority ?? priorityOf(severity, exceedsDeposit);
    const now = this.clock.now();
    const firstQualification = dispute.qualifiedAt === null;
    return this.store.move({
      dispute,
      action: DisputeAction.Qualify,
      actor: staffActor(user, client),
      event: 'QUALIFIED',
      details: {
        before: {
          category: dispute.category,
          severity: dispute.severity,
          priority: dispute.priority,
        },
        after: { category, severity, priority },
      },
      changes: {
        category,
        severity,
        priority,
        qualifiedById: user.id,
        ...(firstQualification && {
          qualifiedAt: now,
          slaDueAt: slaDueAt(now, priority, this.settings.get('disputes.slaHours')),
        }),
      },
    });
  }

  /** Affectation (MFC-11A §5) : un membre de l'équipe qui n'est pas partie à la réservation. */
  async assign(
    user: AuthUser,
    id: string,
    dto: AssignDto,
    client: ClientContext | null,
  ): Promise<Dispute> {
    const dispute = await this.store.get(id);
    const assigneeId = dto.assigneeId ?? user.id;
    const party = this.store.partyOf(dispute, assigneeId);
    if (party || !(await this.store.isStaffUser(assigneeId))) throw assigneeInvalid();
    if (dispute.assigneeId && dispute.assigneeId !== assigneeId && !dto.reassign)
      throw alreadyAssigned();
    const first = dispute.status === DisputeStatus.Open;
    const assigned = await this.store.move({
      dispute,
      action: DisputeAction.Assign,
      actor: staffActor(user, client),
      event: 'ASSIGNED',
      details: { previousAssigneeId: dispute.assigneeId, assigneeId },
      changes: { assigneeId },
    });
    if (first) await this.notifier.assigned(assigned);
    return assigned;
  }

  /**
   * Rejet du dossier (non recevable) : décision motivée, contestable comme les autres. Des frais
   * du retour contestés à tort restent dus (D-056) ; sinon rien n'est retenu.
   */
  async reject(
    user: AuthUser,
    id: string,
    dto: DisputeReasonDto,
    client: ClientContext | null,
  ): Promise<Dispute> {
    const dispute = await this.store.get(id);
    this.assertReason(dto.reason);
    const compensation = dispute.source === 'RETURN_CLAIM' ? (dispute.claimedAmount ?? 0) : 0;
    const settlement = await this.settle(dispute, DecisionType.Rejected, compensation, 0);
    const rejected = await this.store.move({
      dispute,
      action: DisputeAction.Reject,
      actor: staffActor(user, client),
      event: 'REJECTED',
      details: { reason: dto.reason, ...settlement },
      changes: this.decision(user, DecisionType.Rejected, settlement, dto.reason),
    });
    await this.notifier.decided(rejected);
    return rejected;
  }

  async requestInfo(user: AuthUser, id: string, dto: RequestInfoDto, client: ClientContext | null) {
    const dispute = await this.store.get(id);
    this.assertReason(dto.message);
    const hours = dto.dueHours ?? this.settings.get('disputes.infoResponseHours');
    const infoDueAt = new Date(this.clock.now().getTime() + hours * HOUR_MS);
    const waiting = await this.store.move({
      dispute,
      action: DisputeAction.RequestInfo,
      actor: staffActor(user, client),
      event: 'INFO_REQUESTED',
      details: { from: dto.from, message: dto.message, dueAt: infoDueAt },
      changes: { infoFrom: dto.from, infoRequest: dto.message, infoDueAt, infoAnsweredBy: [] },
    });
    const targets: DisputeParty[] = dto.from === 'BOTH' ? ['RENTER', 'OWNER'] : [dto.from];
    await this.notifier.infoRequested(waiting, targets);
    return waiting;
  }

  async startMediation(user: AuthUser, id: string, client: ClientContext | null): Promise<Dispute> {
    const mediation = await this.store.move({
      dispute: await this.store.get(id),
      action: DisputeAction.StartMediation,
      actor: staffActor(user, client),
      event: 'MEDIATION_STARTED',
    });
    await this.notifier.mediation(mediation);
    return mediation;
  }

  /** Suspension (MFC-11C §7) : le SLA est gelé jusqu'à la reprise. */
  async suspend(
    user: AuthUser,
    id: string,
    dto: DisputeReasonDto,
    client: ClientContext | null,
  ): Promise<Dispute> {
    const dispute = await this.store.get(id);
    this.assertReason(dto.reason);
    const remaining = dispute.slaDueAt ? suspendSla(dispute.slaDueAt, this.clock.now()) : null;
    return this.store.move({
      dispute,
      action: DisputeAction.Suspend,
      actor: staffActor(user, client),
      event: 'SUSPENDED',
      details: { reason: dto.reason },
      changes: {
        resumeStatus: dispute.status,
        suspensionReason: dto.reason,
        slaRemainingSeconds: remaining === null ? null : Math.round(remaining / 1000),
        slaDueAt: null,
      },
    });
  }

  async resume(user: AuthUser, id: string, client: ClientContext | null): Promise<Dispute> {
    const dispute = await this.store.get(id);
    const remainingMs =
      dispute.slaRemainingSeconds === null ? null : dispute.slaRemainingSeconds * 1000;
    return this.store.move({
      dispute,
      action: DisputeAction.Resume,
      to: dispute.resumeStatus ?? DisputeStatus.Investigating,
      actor: staffActor(user, client),
      event: 'RESUMED',
      changes: {
        resumeStatus: null,
        suspensionReason: null,
        slaRemainingSeconds: null,
        slaDueAt: resumeSla(remainingMs, this.clock.now()),
      },
    });
  }

  /** Recommandation motivée (MFC-11C §5), non modifiable : un renvoi la remplace par une nouvelle. */
  async recommend(user: AuthUser, id: string, dto: RecommendDto, client: ClientContext | null) {
    const dispute = await this.store.get(id);
    this.assertReason(dto.reason);
    const settlement = await this.settle(
      dispute,
      dto.type,
      dto.ownerCompensation,
      dto.renterRefund ?? 0,
    );
    return this.store.move({
      dispute,
      action: DisputeAction.Recommend,
      actor: staffActor(user, client),
      event: 'RECOMMENDED',
      details: { type: dto.type, reason: dto.reason, ...settlement },
      changes: {
        recommendedType: dto.type,
        recommendedCompensation: settlement.ownerCompensation,
        recommendedRefund: settlement.renterRefundAmount,
        recommendationReason: dto.reason,
        recommendedById: user.id,
        recommendedAt: this.clock.now(),
      },
    });
  }

  async sendBack(
    user: AuthUser,
    id: string,
    dto: DisputeReasonDto,
    client: ClientContext | null,
  ): Promise<Dispute> {
    this.assertReason(dto.reason);
    return this.store.move({
      dispute: await this.store.get(id),
      action: DisputeAction.SendBack,
      actor: staffActor(user, client),
      event: 'SENT_BACK',
      details: { reason: dto.reason },
      changes: {
        recommendedType: null,
        recommendedCompensation: null,
        recommendedRefund: null,
        recommendationReason: null,
        recommendedById: null,
        recommendedAt: null,
      },
    });
  }

  /** Validation de la recommandation (MFC-11D §5) : ouvre le délai d'acceptation ou de recours. */
  async validate(user: AuthUser, id: string, client: ClientContext | null): Promise<Dispute> {
    const dispute = await this.store.get(id);
    const type = dispute.recommendedType ?? DecisionType.Rejected;
    const settlement = await this.settle(
      dispute,
      type,
      dispute.recommendedCompensation ?? 0,
      dispute.recommendedRefund ?? 0,
    );
    applyDisputeRule(() =>
      assertFourEyes({
        amount: settlement.ownerCompensation + settlement.renterRefundAmount,
        threshold: this.settings.get('disputes.fourEyesAmount'),
        recommenderId: dispute.recommendedById,
        validatorId: user.id,
      }),
    );
    const decided = await this.store.move({
      dispute,
      action: DisputeAction.Validate,
      actor: staffActor(user, client),
      event: 'DECISION_VALIDATED',
      details: { type, ...settlement },
      changes: this.decision(user, type, settlement, dispute.recommendationReason ?? ''),
    });
    await this.notifier.decided(decided);
    return decided;
  }

  /** Annulation d'une décision avant son exécution : administration seulement (MFC-11D §9). */
  async cancelDecision(
    user: AuthUser,
    id: string,
    dto: DisputeReasonDto,
    client: ClientContext | null,
  ) {
    if (!isAdminUser(user)) throw adminOnly();
    this.assertReason(dto.reason);
    const dispute = await this.store.get(id);
    return this.store.move({
      dispute,
      action: DisputeAction.CancelDecision,
      actor: staffActor(user, client),
      event: 'DECISION_CANCELLED',
      details: { reason: dto.reason, type: dispute.decisionType },
      changes: { ...CLEARED_DECISION, final: false },
    });
  }

  /**
   * Recours examiné par l'administration, par une autre personne que l'auteur de la décision.
   * Maintenue ou modifiée, la décision devient définitive et s'exécute aussitôt.
   */
  async decideAppeal(
    user: AuthUser,
    id: string,
    dto: AppealDecisionDto,
    client: ClientContext | null,
  ) {
    if (!isAdminUser(user)) throw adminOnly();
    const dispute = await this.store.get(id);
    applyDisputeRule(() => assertAppealReviewer(dispute.decidedById, user.id));
    this.assertReason(dto.reason);
    const actor = staffActor(user, client);
    const common = {
      dispute,
      action: DisputeAction.DecideAppeal,
      actor,
      event: 'APPEAL_DECIDED' as const,
    };
    if (dto.outcome === 'REOPEN') {
      return this.store.move({
        ...common,
        to: DisputeStatus.Investigating,
        details: { outcome: dto.outcome, reason: dto.reason },
        changes: { ...CLEARED_DECISION, final: false },
      });
    }
    let changes: Partial<Dispute> = {
      final: true,
      decisionReason: dto.reason,
      decidedById: user.id,
      decidedAt: this.clock.now(),
    };
    let to = dispute.appealedStatus ?? DisputeStatus.DecisionValidated;
    if (dto.outcome === 'AMEND') {
      const type = dto.type ?? dispute.decisionType ?? DecisionType.Rejected;
      const settlement = await this.settle(
        dispute,
        type,
        dto.ownerCompensation ?? 0,
        dto.renterRefund ?? 0,
      );
      changes = {
        ...this.decision(user, type, settlement, dto.reason),
        final: true,
        appealDeadline: null,
      };
      to = DisputeStatus.DecisionValidated;
    }
    const decided = await this.store.move({
      ...common,
      to,
      details: { outcome: dto.outcome, reason: dto.reason },
      changes,
    });
    await this.notifier.appealDecided(decided);
    await this.bookingDisputes.executeDecision(id);
    return this.store.get(id);
  }

  /** Dossier archivé rouvert à la consultation (MFC-11E §7 « Restauré »). */
  async restore(user: AuthUser, id: string, client: ClientContext | null): Promise<Dispute> {
    if (!isAdminUser(user)) throw adminOnly();
    const dispute = await this.store.get(id);
    if (dispute.archiveStatus !== 'ARCHIVED') return dispute;
    await this.store.disputes.update({ id }, { archiveStatus: 'RESTORED' });
    await this.journal.record(id, 'RESTORED', staffActor(user, client));
    return this.store.get(id);
  }

  private decision(
    user: AuthUser,
    type: DecisionType,
    settlement: Settlement,
    reason: string,
  ): Partial<Dispute> {
    const now = this.clock.now();
    return {
      decisionType: type,
      ownerCompensation: settlement.ownerCompensation,
      retainedDepositAmount: settlement.retainedDepositAmount,
      outstandingAmount: settlement.outstandingAmount,
      renterRefundAmount: settlement.renterRefundAmount,
      decisionReason: reason,
      decidedById: user.id,
      decidedAt: now,
      appealDeadline: new Date(
        now.getTime() + this.settings.get('disputes.appealWindowHours') * HOUR_MS,
      ),
      renterAcceptedAt: null,
      ownerAcceptedAt: null,
    };
  }

  private async settle(dispute: Dispute, type: DecisionType, compensation: number, refund: number) {
    const money = summarize(await this.payments.findBy({ bookingId: dispute.bookingId }));
    const refundableAmount = Math.max(
      0,
      money.paidAmount - money.refundedAmount - money.refundPendingAmount - dispute.depositAmount,
    );
    return applyDisputeRule(() =>
      settle({
        type,
        ownerCompensation: compensation,
        renterRefund: refund,
        depositAmount: dispute.depositAmount,
        refundableAmount,
        maxAmount: this.settings.get('disputes.maxAmount'),
      }),
    );
  }

  private assertReason(reason: string): void {
    applyDisputeRule(() => assertReason(reason, this.settings.get('disputes.reasonMinLength')));
  }
}
