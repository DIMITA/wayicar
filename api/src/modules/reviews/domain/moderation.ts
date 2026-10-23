import { ReviewStatus } from './review-lifecycle';
import { ReviewRuleError } from './review-rule-error';

/** MFC-10C §5 ; sans rôle Modérateur, le support masque et l'administration tranche (D-071). */
export enum ModerationDecision {
  Keep = 'KEEP',
  Hide = 'HIDE',
  Delete = 'DELETE',
  Restore = 'RESTORE',
}

export type ModeratorRole = 'SUPPORT' | 'ADMIN';

const S = ReviewStatus;
const D = ModerationDecision;

const RULES: Record<
  ModerationDecision,
  { from: ReviewStatus[]; to: ReviewStatus; roles: ModeratorRole[] }
> = {
  [D.Keep]: { from: [S.Flagged, S.Published], to: S.Published, roles: ['SUPPORT', 'ADMIN'] },
  [D.Hide]: { from: [S.Flagged, S.Published], to: S.Hidden, roles: ['SUPPORT', 'ADMIN'] },
  [D.Delete]: { from: [S.Flagged, S.Published, S.Hidden], to: S.Deleted, roles: ['ADMIN'] },
  [D.Restore]: { from: [S.Hidden, S.Deleted], to: S.Published, roles: ['ADMIN'] },
};

export function moderate(
  status: ReviewStatus,
  decision: ModerationDecision,
  role: ModeratorRole,
): ReviewStatus {
  const rule = RULES[decision];
  if (!rule.roles.includes(role)) throw new ReviewRuleError('MODERATION_FORBIDDEN', { decision });
  if (!rule.from.includes(status)) {
    throw new ReviewRuleError('MODERATION_TRANSITION_INVALID', { status, decision });
  }
  return rule.to;
}

/** MFC-10D §4 ; ANOMALY : ouvert par la détection automatique (MFC-10B §6). */
export enum ReportReason {
  Spam = 'SPAM',
  FakeReview = 'FAKE_REVIEW',
  Offensive = 'OFFENSIVE',
  Defamation = 'DEFAMATION',
  PersonalData = 'PERSONAL_DATA',
  Harassment = 'HARASSMENT',
  ConflictOfInterest = 'CONFLICT_OF_INTEREST',
  Illegal = 'ILLEGAL',
  Anomaly = 'ANOMALY',
}

export const USER_REPORT_REASONS = Object.values(ReportReason).filter(
  (reason) => reason !== ReportReason.Anomaly,
);

/** MFC-10D §7. */
export enum CaseStatus {
  Open = 'OPEN',
  InReview = 'IN_REVIEW',
  InfoRequired = 'INFO_REQUIRED',
  Resolved = 'RESOLVED',
  Contested = 'CONTESTED',
  Closed = 'CLOSED',
}

export const ACTIVE_CASE_STATUSES = [
  CaseStatus.Open,
  CaseStatus.InReview,
  CaseStatus.InfoRequired,
  CaseStatus.Contested,
];

export enum CaseAction {
  Assign = 'ASSIGN',
  RequestInfo = 'REQUEST_INFO',
  ProvideInfo = 'PROVIDE_INFO',
  Decide = 'DECIDE',
  Contest = 'CONTEST',
  Close = 'CLOSE',
}

const CS = CaseStatus;
const A = CaseAction;

const TRANSITIONS: Partial<Record<CaseStatus, Partial<Record<CaseAction, CaseStatus>>>> = {
  [CS.Open]: { [A.Assign]: CS.InReview, [A.RequestInfo]: CS.InfoRequired, [A.Decide]: CS.Resolved },
  [CS.InReview]: { [A.RequestInfo]: CS.InfoRequired, [A.Decide]: CS.Resolved },
  [CS.InfoRequired]: { [A.ProvideInfo]: CS.InReview, [A.Decide]: CS.Resolved },
  [CS.Resolved]: { [A.Contest]: CS.Contested, [A.Close]: CS.Closed },
  [CS.Contested]: { [A.Decide]: CS.Closed },
};

export function caseTransition(status: CaseStatus, action: CaseAction): CaseStatus {
  const next = TRANSITIONS[status]?.[action];
  if (!next) throw new ReviewRuleError('CASE_TRANSITION_INVALID', { status, action });
  return next;
}

/** Un recours est examiné par l'administration, par une autre personne que la première fois. */
export function assertCanDecide(
  reviewCase: { status: CaseStatus; decidedBy: string | null },
  actor: { id: string; role: ModeratorRole },
): void {
  if (reviewCase.status !== CS.Contested) return;
  if (actor.role !== 'ADMIN') throw new ReviewRuleError('CASE_APPEAL_ADMIN_ONLY');
  if (reviewCase.decidedBy === actor.id) throw new ReviewRuleError('CASE_APPEAL_SAME_MODERATOR');
}

const DAY_MS = 86_400_000;

const appealEnds = (decidedAt: Date, windowDays: number) =>
  decidedAt.getTime() + windowDays * DAY_MS;

export function assertCanContest(
  reviewCase: { status: CaseStatus; decidedAt: Date | null; appeals: number },
  now: Date,
  rules: { appealWindowDays: number; maxAppeals: number },
): void {
  if (reviewCase.status !== CS.Resolved) throw new ReviewRuleError('CASE_NOT_CONTESTABLE');
  if (reviewCase.appeals >= rules.maxAppeals) {
    throw new ReviewRuleError('CASE_APPEAL_LIMIT', { max: rules.maxAppeals });
  }
  if (now.getTime() >= appealEnds(reviewCase.decidedAt!, rules.appealWindowDays)) {
    throw new ReviewRuleError('CASE_APPEAL_CLOSED');
  }
}

export const isClosable = (
  reviewCase: { status: CaseStatus; decidedAt: Date | null },
  now: Date,
  appealWindowDays: number,
) =>
  reviewCase.status === CS.Resolved &&
  now.getTime() >= appealEnds(reviewCase.decidedAt!, appealWindowDays);

/** Sanctions progressives (MFC-10D §3) ; au-delà, la suspension du compte relève de MFC-13. */
export enum SanctionType {
  Warning = 'WARNING',
  /** Plus d'avis ni de réponse pendant `reviews.reviewBanDays`. */
  ReviewBan = 'REVIEW_BAN',
  /** Signalée au support pour une éventuelle suspension du compte. */
  AccountReview = 'ACCOUNT_REVIEW',
}

export function nextSanction(previousSanctions: number): SanctionType {
  if (previousSanctions <= 0) return SanctionType.Warning;
  if (previousSanctions === 1) return SanctionType.ReviewBan;
  return SanctionType.AccountReview;
}
