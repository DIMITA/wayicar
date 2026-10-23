import { DisputeRuleError } from './dispute-rule-error';

/**
 * Statuts de MFC-11A §7, MFC-11C §7 et MFC-11D §7 réunis dans un seul dossier. « Brouillon » reste
 * sur le téléphone (D-077). « Décision en attente » est RECOMMENDED : la recommandation attend sa
 * validation.
 */
export enum DisputeStatus {
  /** Recevable et qualifié, en attente d'un gestionnaire. */
  Open = 'OPEN',
  /** Qualification automatique impossible : analyse initiale par l'équipe. */
  ToQualify = 'TO_QUALIFY',
  /** Non recevable ; s'exécute comme une décision (recours possible). */
  Rejected = 'REJECTED',
  Investigating = 'INVESTIGATING',
  AwaitingInfo = 'AWAITING_INFO',
  Mediation = 'MEDIATION',
  Recommended = 'RECOMMENDED',
  Suspended = 'SUSPENDED',
  DecisionValidated = 'DECISION_VALIDATED',
  Appealed = 'APPEALED',
  PaymentInProgress = 'PAYMENT_IN_PROGRESS',
  Closed = 'CLOSED',
}

export enum DisputeAction {
  Qualify = 'QUALIFY',
  Assign = 'ASSIGN',
  Reject = 'REJECT',
  RequestInfo = 'REQUEST_INFO',
  InfoReceived = 'INFO_RECEIVED',
  StartMediation = 'START_MEDIATION',
  Suspend = 'SUSPEND',
  Resume = 'RESUME',
  Recommend = 'RECOMMEND',
  SendBack = 'SEND_BACK',
  Validate = 'VALIDATE',
  CancelDecision = 'CANCEL_DECISION',
  Appeal = 'APPEAL',
  DecideAppeal = 'DECIDE_APPEAL',
  LapseAgreement = 'LAPSE_AGREEMENT',
  Execute = 'EXECUTE',
  Close = 'CLOSE',
}

const S = DisputeStatus;
const A = DisputeAction;

/** Instruction en cours : réaffectation et requalification ne changent pas le statut. */
const UNDER_REVIEW = [
  S.Investigating,
  S.AwaitingInfo,
  S.Mediation,
  S.Recommended,
  S.Suspended,
  S.Appealed,
];

/** `to: 'SAME'` : le statut ne change pas ; null : le service le choisit (reprise, recours). */
const TRANSITIONS: Record<
  DisputeAction,
  { from: readonly DisputeStatus[]; to: DisputeStatus | 'SAME' | null }[]
> = {
  [A.Qualify]: [
    { from: [S.ToQualify], to: S.Open },
    { from: [S.Open, S.Investigating, S.AwaitingInfo, S.Mediation], to: 'SAME' },
  ],
  [A.Assign]: [
    { from: [S.Open], to: S.Investigating },
    { from: UNDER_REVIEW, to: 'SAME' },
  ],
  [A.Reject]: [{ from: [S.Open, S.ToQualify, S.Investigating], to: S.Rejected }],
  [A.RequestInfo]: [{ from: [S.Investigating, S.Mediation], to: S.AwaitingInfo }],
  [A.InfoReceived]: [{ from: [S.AwaitingInfo], to: S.Investigating }],
  [A.StartMediation]: [{ from: [S.Investigating], to: S.Mediation }],
  [A.Suspend]: [{ from: [S.Investigating, S.AwaitingInfo, S.Mediation], to: S.Suspended }],
  [A.Resume]: [{ from: [S.Suspended], to: null }],
  [A.Recommend]: [{ from: [S.Investigating, S.Mediation], to: S.Recommended }],
  [A.SendBack]: [{ from: [S.Recommended], to: S.Investigating }],
  [A.Validate]: [{ from: [S.Recommended], to: S.DecisionValidated }],
  [A.CancelDecision]: [{ from: [S.DecisionValidated, S.Rejected], to: S.Investigating }],
  [A.Appeal]: [{ from: [S.DecisionValidated, S.Rejected], to: S.Appealed }],
  [A.DecideAppeal]: [{ from: [S.Appealed], to: null }],
  [A.LapseAgreement]: [{ from: [S.DecisionValidated], to: S.Mediation }],
  [A.Execute]: [{ from: [S.DecisionValidated, S.Rejected], to: S.PaymentInProgress }],
  [A.Close]: [{ from: [S.PaymentInProgress], to: S.Closed }],
};

/** Statut d'arrivée ; null quand le service le choisit. */
export function nextDisputeStatus(
  from: DisputeStatus,
  action: DisputeAction,
): DisputeStatus | null {
  const transition = TRANSITIONS[action].find((candidate) => candidate.from.includes(from));
  if (!transition)
    throw new DisputeRuleError('DISPUTE_TRANSITION_INVALID', { status: from, action });
  return transition.to === 'SAME' ? from : transition.to;
}

export const isActive = (status: DisputeStatus) => status !== S.Closed;

/** Décision rendue, en attente d'exécution : acceptation ou recours des parties. */
export const DECIDED_STATUSES: readonly DisputeStatus[] = [S.DecisionValidated, S.Rejected];

const SLA_STATUSES: readonly DisputeStatus[] = [
  S.Open,
  S.Investigating,
  S.AwaitingInfo,
  S.Mediation,
  S.Recommended,
  S.Appealed,
];

/** Le SLA court de la qualification à la décision (MFC-11A §6), gelé pendant une suspension. */
export const slaRunning = (status: DisputeStatus) => SLA_STATUSES.includes(status);
