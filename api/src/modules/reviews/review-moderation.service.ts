import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { UserRole } from '../users/entities/user.entity';
import {
  assertCanContest,
  assertCanDecide,
  CaseAction,
  CaseStatus,
  caseTransition,
  ModerationDecision,
  ModeratorRole,
  moderate,
  nextSanction,
  ReportReason,
  SanctionType,
} from './domain/moderation';
import { isVisible, ReviewStatus } from './domain/review-lifecycle';
import { ReviewCase, ReviewTarget } from './entities/review-case.entity';
import { ReviewReport } from './entities/review-report.entity';
import { ReviewSanction } from './entities/review-sanction.entity';
import { Review } from './entities/review.entity';
import { isUniqueViolation } from '../vehicles/vehicles.errors';
import { ReputationService } from './reputation.service';
import { ReviewCases } from './review-cases';
import { Actor, ReviewJournal } from './review-journal';
import { ReviewNotifier } from './review-notifier';
import {
  applyReviewRule,
  caseNotFound,
  infoNotRequested,
  notCaseParty,
  reportDuplicate,
  reportOwnContent,
  reviewNotFound,
  sanctionAlreadyLifted,
  sanctionNotFound,
} from './reviews.errors';

const DAY_MS = 86_400_000;
const STAFF = new Set([UserRole.Support, UserRole.Admin]);

export interface ReportInput {
  target: ReviewTarget;
  reason: ReportReason;
  details?: string;
}

/**
 * Signalements, dossiers de modération, recours et sanctions (MFC-10C, MFC-10D). Un contenu
 * signalé reste visible jusqu'à la décision ; un dossier regroupe les signalements d'un même
 * contenu ; un recours est examiné par un autre administrateur.
 */
@Injectable()
export class ReviewModerationService {
  constructor(
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    @InjectRepository(ReviewCase) private readonly cases: Repository<ReviewCase>,
    @InjectRepository(ReviewReport) private readonly reports: Repository<ReviewReport>,
    @InjectRepository(ReviewSanction) private readonly sanctions: Repository<ReviewSanction>,
    private readonly caseStore: ReviewCases,
    private readonly reputation: ReputationService,
    private readonly journal: ReviewJournal,
    private readonly notifier: ReviewNotifier,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /** Signalement par un utilisateur (MFC-10D §5 étapes 1 et 2). */
  async report(user: AuthUser, reviewId: string, input: ReportInput, client: ClientContext) {
    const review = await this.visibleReview(reviewId);
    if (
      input.target === 'RESPONSE' &&
      !(review.responseStatus && isVisible(review.responseStatus))
    ) {
      throw reviewNotFound();
    }
    if (offenderOf(review, input.target) === user.id) throw reportOwnContent();
    if (await this.reports.existsBy({ reviewId, target: input.target, reporterId: user.id })) {
      throw reportDuplicate();
    }
    const { reviewCase, created } = await this.caseStore.openOrJoin(review, input.target, 'USER');
    try {
      await this.reports.save(
        this.reports.create({
          caseId: reviewCase.id,
          reviewId,
          target: input.target,
          reporterId: user.id,
          reason: input.reason,
          details: input.details?.trim() || null,
        }),
      );
    } catch (error) {
      if (isUniqueViolation(error, 'uq_review_reports_reporter')) throw reportDuplicate();
      throw error;
    }
    await this.journal.record({
      reviewId,
      caseId: reviewCase.id,
      type: 'REPORTED',
      actor: { id: user.id, role: 'USER', client },
      details: { target: input.target, reason: input.reason },
    });
    if (created) await this.notifier.reported(review, reviewCase);
    return { reference: reviewCase.reference, status: reviewCase.status };
  }

  /** Dossiers d'une personne : ceux qui visent ses contenus et ceux qu'elle a ouverts. */
  async myCases(user: AuthUser) {
    const reported = await this.reports.find({ where: { reporterId: user.id } });
    const authored = await this.reviews.find({
      where: [{ authorId: user.id }, { subjectId: user.id }],
      select: { id: true, authorId: true, subjectId: true },
    });
    const caseIds = new Set(reported.map((report) => report.caseId));
    const own = await this.cases.find({
      where: { reviewId: In(authored.map((review) => review.id)) },
      order: { createdAt: 'DESC' },
    });
    const ownMine = own.filter((item) => {
      const review = authored.find((candidate) => candidate.id === item.reviewId)!;
      return offenderOf(review, item.target) === user.id;
    });
    const joined = caseIds.size
      ? await this.cases.find({ where: { id: In([...caseIds]) }, order: { createdAt: 'DESC' } })
      : [];
    const byId = new Map([...ownMine, ...joined].map((item) => [item.id, item]));
    return [...byId.values()].map((item) => this.caseView(item));
  }

  async provideInfo(user: AuthUser, caseId: string, message: string, client: ClientContext) {
    const reviewCase = await this.getCase(caseId);
    await this.assertParty(reviewCase, user.id);
    if (reviewCase.status !== CaseStatus.InfoRequired) throw infoNotRequested();
    reviewCase.status = applyReviewRule(() =>
      caseTransition(reviewCase.status, CaseAction.ProvideInfo),
    );
    await this.cases.save(reviewCase);
    await this.journal.record({
      reviewId: reviewCase.reviewId,
      caseId,
      type: 'INFO_PROVIDED',
      actor: { id: user.id, role: 'USER', client },
      details: { message },
    });
    return this.caseView(reviewCase);
  }

  /** Recours contre une décision (MFC-10D §6), limité en nombre et en durée. */
  async contest(user: AuthUser, caseId: string, reason: string, client: ClientContext) {
    const reviewCase = await this.getCase(caseId);
    await this.assertParty(reviewCase, user.id);
    applyReviewRule(() =>
      assertCanContest(reviewCase, this.clock.now(), {
        appealWindowDays: this.settings.get('reviews.appealWindowDays'),
        maxAppeals: this.settings.get('reviews.maxAppeals'),
      }),
    );
    Object.assign(reviewCase, {
      status: CaseStatus.Contested,
      appeals: reviewCase.appeals + 1,
      contestedBy: user.id,
      contestReason: reason,
    });
    await this.cases.save(reviewCase);
    await this.journal.record({
      reviewId: reviewCase.reviewId,
      caseId,
      type: 'CONTESTED',
      actor: { id: user.id, role: 'USER', client },
      details: { reason },
    });
    return this.caseView(reviewCase);
  }

  async listCases(query: { status?: string; page?: number; pageSize?: number }) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 20, this.settings.get('reviews.pageMaxSize'));
    const [items, total] = await this.cases.findAndCount({
      where: query.status ? { status: query.status as CaseStatus } : {},
      order: { createdAt: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    const counts = await this.reportCounts(items.map((item) => item.id));
    return {
      items: items.map((item) => ({ ...this.caseView(item), reports: counts.get(item.id) ?? 0 })),
      total,
      page,
      pageSize,
    };
  }

  async caseDetail(caseId: string) {
    const reviewCase = await this.getCase(caseId);
    const review = await this.reviews.findOneByOrFail({ id: reviewCase.reviewId });
    const reports = await this.reports.find({ where: { caseId }, order: { createdAt: 'ASC' } });
    const history = await this.journal.ofCase(caseId);
    return {
      case: this.caseView(reviewCase),
      review: adminReview(review),
      reports: reports.map((report) => ({
        reporterId: report.reporterId,
        reason: report.reason,
        details: report.details,
        createdAt: report.createdAt,
      })),
      history: history.map((event) => ({
        type: event.type,
        actorRole: event.actorRole,
        details: event.details,
        occurredAt: event.occurredAt,
      })),
    };
  }

  async assign(staff: AuthUser, caseId: string, client: ClientContext) {
    const reviewCase = await this.getCase(caseId);
    reviewCase.status = applyReviewRule(() => caseTransition(reviewCase.status, CaseAction.Assign));
    reviewCase.assigneeId = staff.id;
    await this.cases.save(reviewCase);
    await this.journal.record({
      reviewId: reviewCase.reviewId,
      caseId,
      type: 'CASE_ASSIGNED',
      actor: staffActor(staff, client),
    });
    return this.caseView(reviewCase);
  }

  async requestInfo(
    staff: AuthUser,
    caseId: string,
    input: { to: 'AUTHOR' | 'REPORTERS' | 'BOTH'; message: string },
    client: ClientContext,
  ) {
    const reviewCase = await this.getCase(caseId);
    reviewCase.status = applyReviewRule(() =>
      caseTransition(reviewCase.status, CaseAction.RequestInfo),
    );
    reviewCase.infoRequest = input.message;
    await this.cases.save(reviewCase);
    const review = await this.reviews.findOneByOrFail({ id: reviewCase.reviewId });
    const recipients = [
      ...(input.to === 'REPORTERS' ? [] : [offenderOf(review, reviewCase.target)]),
      ...(input.to === 'AUTHOR' ? [] : await this.reporterIds(caseId)),
    ];
    await this.journal.record({
      reviewId: review.id,
      caseId,
      type: 'INFO_REQUESTED',
      actor: staffActor(staff, client),
      details: { to: input.to, message: input.message },
    });
    await this.notifier.infoRequested([...new Set(recipients)], review, reviewCase);
    return this.caseView(reviewCase);
  }

  /**
   * Décision motivée (MFC-10C §5) : maintien, masquage, suppression logique, remise en ligne. Un
   * recours est tranché par un autre administrateur et clôt le dossier.
   */
  async decide(
    staff: AuthUser,
    caseId: string,
    input: { decision: ModerationDecision; reason: string; sanction?: boolean },
    client: ClientContext,
  ) {
    const reviewCase = await this.getCase(caseId);
    const role = moderatorRole(staff);
    applyReviewRule(() => assertCanDecide(reviewCase, { id: staff.id, role }));
    const contested = reviewCase.status === CaseStatus.Contested;
    const review = await this.reviews.findOneByOrFail({ id: reviewCase.reviewId });
    const from = statusOf(review, reviewCase.target);
    const to = from === null ? null : moderatedStatus(from, input.decision, role);
    const now = this.clock.now();
    Object.assign(reviewCase, {
      status: applyReviewRule(() => caseTransition(reviewCase.status, CaseAction.Decide)),
      decision: input.decision,
      decisionReason: input.reason,
      decidedBy: staff.id,
      decidedAt: now,
      closedAt: contested ? now : null,
    });
    if (to) setStatusOf(review, reviewCase.target, to);
    await this.reviews.save(review);
    await this.cases.save(reviewCase);
    await this.journal.record({
      reviewId: review.id,
      caseId,
      type: 'MODERATED',
      actor: staffActor(staff, client),
      details: { decision: input.decision, reason: input.reason, from, to, appeal: contested },
    });
    const offender = offenderOf(review, reviewCase.target);
    if (input.sanction) await this.sanction(staff, review, reviewCase, offender, role, client);
    if (reviewCase.target === 'REVIEW')
      await this.reputation.afterReviewChange(review, 'MODERATION');
    const parties = [...new Set([offender, ...(await this.reporterIds(caseId))])];
    if (contested) await this.notifier.appealDecided(parties, review, reviewCase);
    else await this.notifier.moderated(parties, review, reviewCase, this.appealDeadline(now));
    return this.caseView(reviewCase);
  }

  async liftSanction(admin: AuthUser, sanctionId: string, reason: string, client: ClientContext) {
    const sanction = await this.sanctions.findOneBy({ id: sanctionId });
    if (!sanction) throw sanctionNotFound();
    if (sanction.liftedAt) throw sanctionAlreadyLifted();
    Object.assign(sanction, { liftedAt: this.clock.now(), liftedBy: admin.id });
    await this.sanctions.save(sanction);
    await this.journal.record({
      caseId: sanction.caseId,
      type: 'SANCTION_LIFTED',
      actor: staffActor(admin, client),
      details: { sanctionId, userId: sanction.userId, reason },
    });
    return sanction;
  }

  sanctionsOf(userId: string): Promise<ReviewSanction[]> {
    return this.sanctions.find({ where: { userId }, order: { createdAt: 'ASC' } });
  }

  private async sanction(
    staff: AuthUser,
    review: Review,
    reviewCase: ReviewCase,
    userId: string,
    role: ModeratorRole,
    client: ClientContext,
  ): Promise<void> {
    if (role !== 'ADMIN')
      applyReviewRule(() => moderate(ReviewStatus.Hidden, ModerationDecision.Delete, role));
    const previous = await this.sanctions.countBy({ userId, liftedAt: IsNull() });
    const type = nextSanction(previous);
    const until =
      type === SanctionType.ReviewBan
        ? new Date(this.clock.now().getTime() + this.settings.get('reviews.reviewBanDays') * DAY_MS)
        : null;
    await this.sanctions.save(
      this.sanctions.create({
        userId,
        type,
        caseId: reviewCase.id,
        reason: reviewCase.decisionReason!,
        until,
        decidedBy: staff.id,
      }),
    );
    reviewCase.sanction = type;
    await this.cases.save(reviewCase);
    await this.journal.record({
      reviewId: review.id,
      caseId: reviewCase.id,
      type: 'SANCTIONED',
      actor: staffActor(staff, client),
      details: { userId, type, until },
    });
    await this.notifier.sanctioned(userId, review, reviewCase, type, until);
  }

  private async visibleReview(id: string): Promise<Review> {
    const review = await this.reviews.findOneBy({ id });
    if (!review || !isVisible(review.status)) throw reviewNotFound();
    return review;
  }

  private async getCase(id: string): Promise<ReviewCase> {
    const reviewCase = await this.cases.findOneBy({ id });
    if (!reviewCase) throw caseNotFound();
    return reviewCase;
  }

  private async assertParty(reviewCase: ReviewCase, userId: string): Promise<void> {
    const review = await this.reviews.findOneByOrFail({ id: reviewCase.reviewId });
    if (offenderOf(review, reviewCase.target) === userId) return;
    if (await this.reports.existsBy({ caseId: reviewCase.id, reporterId: userId })) return;
    throw notCaseParty();
  }

  private async reporterIds(caseId: string): Promise<string[]> {
    const reports = await this.reports.find({ where: { caseId }, select: { reporterId: true } });
    return reports.map((report) => report.reporterId);
  }

  private async reportCounts(caseIds: string[]): Promise<Map<string, number>> {
    if (!caseIds.length) return new Map();
    const rows = await this.reports
      .createQueryBuilder('r')
      .select('r."caseId"', 'caseId')
      .addSelect('COUNT(*)', 'count')
      .where('r."caseId" IN (:...caseIds)', { caseIds })
      .groupBy('r."caseId"')
      .getRawMany<{ caseId: string; count: string }>();
    return new Map(rows.map((row) => [row.caseId, Number(row.count)]));
  }

  private appealDeadline(decidedAt: Date): Date {
    return new Date(decidedAt.getTime() + this.settings.get('reviews.appealWindowDays') * DAY_MS);
  }

  private caseView(reviewCase: ReviewCase) {
    return {
      id: reviewCase.id,
      reference: reviewCase.reference,
      reviewId: reviewCase.reviewId,
      target: reviewCase.target,
      status: reviewCase.status,
      source: reviewCase.source,
      decision: reviewCase.decision,
      decisionReason: reviewCase.decisionReason,
      decidedAt: reviewCase.decidedAt,
      appealDeadline:
        reviewCase.decidedAt && reviewCase.status === CaseStatus.Resolved
          ? this.appealDeadline(reviewCase.decidedAt)
          : null,
      infoRequest: reviewCase.infoRequest,
      sanction: reviewCase.sanction,
      createdAt: reviewCase.createdAt,
    };
  }
}

/** Auteur du contenu visé : l'avis est de son auteur, la réponse de la personne notée. */
export const offenderOf = (review: Pick<Review, 'authorId' | 'subjectId'>, target: ReviewTarget) =>
  target === 'REVIEW' ? review.authorId : review.subjectId;

const statusOf = (review: Review, target: ReviewTarget) =>
  target === 'REVIEW' ? review.status : review.responseStatus;

function setStatusOf(review: Review, target: ReviewTarget, status: ReviewStatus): void {
  if (target === 'REVIEW') review.status = status;
  else review.responseStatus = status;
}

/** Les décisions s'appliquent aussi aux réponses, selon les mêmes règles. */
const moderatedStatus = (from: ReviewStatus, decision: ModerationDecision, role: ModeratorRole) =>
  applyReviewRule(() => moderate(from, decision, role));

export const moderatorRole = (user: AuthUser): ModeratorRole =>
  user.roles.includes(UserRole.Admin) ? 'ADMIN' : 'SUPPORT';

export const isStaff = (user: AuthUser) => user.roles.some((role) => STAFF.has(role));

const staffActor = (user: AuthUser, client: ClientContext): Actor => ({
  id: user.id,
  role: moderatorRole(user),
  client,
});

export function adminReview(review: Review) {
  return {
    id: review.id,
    bookingId: review.bookingId,
    vehicleId: review.vehicleId,
    authorId: review.authorId,
    authorRole: review.authorRole,
    subjectId: review.subjectId,
    status: review.status,
    rating: review.rating,
    criteria: review.criteria,
    comment: review.comment,
    anomalies: review.anomalies,
    submittedAt: review.submittedAt,
    publishedAt: review.publishedAt,
    editCount: review.editCount,
    response: review.response,
    responseStatus: review.responseStatus,
    responseAt: review.responseAt,
  };
}
