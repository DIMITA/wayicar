/** Statuts du dossier KYC : union de MFC-02G §3 et des statuts de recours de MFC-02H §7. */
export enum KycStatus {
  NotStarted = 'NOT_STARTED',
  InProgress = 'IN_PROGRESS',
  InfoRequired = 'INFO_REQUIRED',
  ManualReview = 'MANUAL_REVIEW',
  Verified = 'VERIFIED',
  Suspended = 'SUSPENDED',
  Expired = 'EXPIRED',
  Rejected = 'REJECTED',
  Revoked = 'REVOKED',
  AppealPending = 'APPEAL_PENDING',
  RejectedFinal = 'REJECTED_FINAL',
}

const S = KycStatus;

/**
 * MFC-02G §6, complété par MFC-02H : le recours (Refusé → Recours en cours), la demande de
 * compléments après revue manuelle, le refus définitif et la réactivation d'un dossier suspendu.
 */
const TRANSITIONS: Record<KycStatus, readonly KycStatus[]> = {
  [S.NotStarted]: [S.InProgress],
  [S.InProgress]: [S.InfoRequired, S.ManualReview, S.Verified],
  [S.InfoRequired]: [S.InProgress],
  [S.ManualReview]: [S.Verified, S.Rejected, S.InfoRequired, S.RejectedFinal],
  [S.AppealPending]: [S.Verified, S.Rejected, S.InfoRequired, S.RejectedFinal],
  [S.Verified]: [S.Expired, S.Suspended, S.Revoked],
  [S.Suspended]: [S.Verified],
  [S.Expired]: [S.InProgress],
  [S.Rejected]: [S.InProgress, S.AppealPending, S.RejectedFinal],
  [S.Revoked]: [S.InProgress],
  [S.RejectedFinal]: [],
};

export function canTransition(from: KycStatus, to: KycStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** L'utilisateur peut déposer des documents et transmettre son dossier. */
export function canStartReview(status: KycStatus): boolean {
  return canTransition(status, S.InProgress);
}

export function grantsVerifiedAccess(status: KycStatus): boolean {
  return status === S.Verified;
}

/** Une modification du nom ou de la date de naissance invaliderait la vérification (MFC-02A §6). */
export function isIdentityLocked(status: KycStatus): boolean {
  return [S.InProgress, S.ManualReview, S.AppealPending, S.Verified, S.Suspended].includes(status);
}

export function isAwaitingDecision(status: KycStatus): boolean {
  return status === S.ManualReview || status === S.AppealPending;
}
