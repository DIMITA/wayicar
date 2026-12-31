import { canTransition, isAwaitingDecision, KycStatus } from './kyc-status';

/** Motifs de refus de MFC-02H §4. */
export enum KycRejectionReason {
  DocumentExpired = 'DOCUMENT_EXPIRED',
  DocumentUnreadable = 'DOCUMENT_UNREADABLE',
  IdentityMismatch = 'IDENTITY_MISMATCH',
  SuspectedForgery = 'SUSPECTED_FORGERY',
  BiometricFailure = 'BIOMETRIC_FAILURE',
  LicenceInvalid = 'LICENCE_INVALID',
  InsufficientProof = 'INSUFFICIENT_PROOF',
  SuspectedFraud = 'SUSPECTED_FRAUD',
}

export type KycRuleCode =
  | 'KYC_TRANSITION_FORBIDDEN'
  | 'KYC_TEMPORARILY_LOCKED'
  | 'KYC_APPEAL_LIMIT_REACHED'
  | 'KYC_APPEAL_WINDOW_CLOSED';

export class KycRuleError extends Error {
  constructor(
    readonly code: KycRuleCode,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}

export interface KycPolicy {
  maxRejectionsBeforeFinal: number;
  maxAppeals: number;
  appealWindowDays: number;
  maxSelfieFailures: number;
  selfieFailureLockHours: number;
}

export interface KycDossierState {
  status: KycStatus;
  rejectionCount: number;
  appealCount: number;
  selfieFailureCount: number;
  lockedUntil: Date | null;
  lastRejectedAt: Date | null;
  rejectionReason: KycRejectionReason | null;
  verifiedAt: Date | null;
  /** AAAA-MM-JJ : expiration du premier document du dossier validé. */
  expiresOn: string | null;
  expiryReminderSentAt: Date | null;
}

export interface KycTransition {
  from: KycStatus;
  to: KycStatus;
}

export function initialDossierState(): KycDossierState {
  return {
    status: KycStatus.NotStarted,
    rejectionCount: 0,
    appealCount: 0,
    selfieFailureCount: 0,
    lockedUntil: null,
    lastRejectedAt: null,
    rejectionReason: null,
    verifiedAt: null,
    expiresOn: null,
    expiryReminderSentAt: null,
  };
}

const DAY_MS = 86_400_000;

export class KycDossier {
  private constructor(
    private state: KycDossierState,
    private readonly policy: KycPolicy,
  ) {}

  static restore(state: KycDossierState, policy: KycPolicy): KycDossier {
    return new KycDossier({ ...state }, policy);
  }

  snapshot(): KycDossierState {
    return { ...this.state };
  }

  get status(): KycStatus {
    return this.state.status;
  }

  startReview(now: Date): KycTransition {
    const { lockedUntil } = this.state;
    if (lockedUntil && lockedUntil > now) {
      throw new KycRuleError('KYC_TEMPORARILY_LOCKED', { lockedUntil });
    }
    return this.moveTo(KycStatus.InProgress);
  }

  /** Orientation après les contrôles automatiques (MFC-02G §6). */
  route(outcome: KycStatus.ManualReview | KycStatus.InfoRequired): KycTransition {
    return this.moveTo(outcome);
  }

  approve(expiresOn: string | null, now: Date): KycTransition {
    this.assertAwaitingDecision();
    const transition = this.moveTo(KycStatus.Verified);
    Object.assign(this.state, {
      verifiedAt: now,
      expiresOn,
      expiryReminderSentAt: null,
      rejectionReason: null,
      selfieFailureCount: 0,
    });
    return transition;
  }

  /** Décision sur une pièce ajoutée après validation : l'identité reste vérifiée. */
  decideSupplement(expiresOn: string | null): KycTransition {
    if (this.state.status !== KycStatus.Verified) {
      throw new KycRuleError('KYC_TRANSITION_FORBIDDEN', { from: this.state.status });
    }
    if (expiresOn !== this.state.expiresOn) {
      Object.assign(this.state, { expiresOn, expiryReminderSentAt: null });
    }
    return { from: KycStatus.Verified, to: KycStatus.Verified };
  }

  reject(reason: KycRejectionReason, now: Date, options: { final?: boolean } = {}): KycTransition {
    this.assertAwaitingDecision();
    const rejectionCount = this.state.rejectionCount + 1;
    const final = options.final || rejectionCount >= this.policy.maxRejectionsBeforeFinal;
    const transition = this.moveTo(final ? KycStatus.RejectedFinal : KycStatus.Rejected);
    Object.assign(this.state, { rejectionCount, lastRejectedAt: now, rejectionReason: reason });
    if (reason === KycRejectionReason.BiometricFailure) this.registerSelfieFailure(now);
    return transition;
  }

  requestInformation(options: { selfieRetake: boolean }, now: Date): KycTransition {
    this.assertAwaitingDecision();
    const transition = this.moveTo(KycStatus.InfoRequired);
    if (options.selfieRetake) this.registerSelfieFailure(now);
    return transition;
  }

  appeal(now: Date): KycTransition {
    if (this.state.status === KycStatus.Rejected) {
      if (this.state.appealCount >= this.policy.maxAppeals) {
        throw new KycRuleError('KYC_APPEAL_LIMIT_REACHED');
      }
      const deadline = this.appealDeadline();
      if (deadline && now > deadline) throw new KycRuleError('KYC_APPEAL_WINDOW_CLOSED');
    }
    const transition = this.moveTo(KycStatus.AppealPending);
    this.state.appealCount += 1;
    return transition;
  }

  appealDeadline(): Date | null {
    const { status, appealCount, lastRejectedAt } = this.state;
    if (status !== KycStatus.Rejected || appealCount >= this.policy.maxAppeals || !lastRejectedAt) {
      return null;
    }
    return new Date(lastRejectedAt.getTime() + this.policy.appealWindowDays * DAY_MS);
  }

  close(): KycTransition {
    if (this.state.status !== KycStatus.Rejected) {
      throw new KycRuleError('KYC_TRANSITION_FORBIDDEN', { from: this.state.status });
    }
    return this.moveTo(KycStatus.RejectedFinal);
  }

  suspend(): KycTransition {
    return this.moveTo(KycStatus.Suspended);
  }

  reactivate(): KycTransition {
    return this.moveTo(KycStatus.Verified);
  }

  revoke(): KycTransition {
    return this.moveTo(KycStatus.Revoked);
  }

  expireIfDue(today: string): KycTransition | null {
    const { status, expiresOn } = this.state;
    if (status !== KycStatus.Verified || !expiresOn || expiresOn >= today) return null;
    return this.moveTo(KycStatus.Expired);
  }

  needsExpiryReminder(today: string, reminderDays: number): boolean {
    const { status, expiresOn, expiryReminderSentAt } = this.state;
    if (status !== KycStatus.Verified || !expiresOn || expiryReminderSentAt) return false;
    return daysBetween(today, expiresOn) <= reminderDays;
  }

  markReminderSent(now: Date): void {
    this.state.expiryReminderSentAt = now;
  }

  private registerSelfieFailure(now: Date): void {
    const failures = this.state.selfieFailureCount + 1;
    if (failures >= this.policy.maxSelfieFailures) {
      this.state.selfieFailureCount = 0;
      this.state.lockedUntil = new Date(
        now.getTime() + this.policy.selfieFailureLockHours * 3_600_000,
      );
    } else {
      this.state.selfieFailureCount = failures;
    }
  }

  private assertAwaitingDecision(): void {
    if (!isAwaitingDecision(this.state.status)) {
      throw new KycRuleError('KYC_TRANSITION_FORBIDDEN', { from: this.state.status });
    }
  }

  private moveTo(to: KycStatus): KycTransition {
    const from = this.state.status;
    if (!canTransition(from, to)) throw new KycRuleError('KYC_TRANSITION_FORBIDDEN', { from, to });
    this.state.status = to;
    return { from, to };
  }
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

const SUPPORT_HINT = 'Contactez le support Wayicar pour en savoir plus.';

const PUBLIC_REJECTIONS: Record<KycRejectionReason, { code: string; message: string }> = {
  [KycRejectionReason.DocumentExpired]: {
    code: 'DOCUMENT_EXPIRED',
    message: 'Un de vos documents est expiré. Envoyez un document en cours de validité.',
  },
  [KycRejectionReason.DocumentUnreadable]: {
    code: 'DOCUMENT_UNREADABLE',
    message:
      'Un de vos documents est illisible ou incomplet. Reprenez la photo bien à plat, sans reflet ni flou.',
  },
  [KycRejectionReason.IdentityMismatch]: {
    code: 'IDENTITY_MISMATCH',
    message: 'Les informations de vos documents ne correspondent pas à votre identité déclarée.',
  },
  [KycRejectionReason.BiometricFailure]: {
    code: 'BIOMETRIC_FAILURE',
    message:
      'Votre selfie ne permet pas de vous reconnaître. Reprenez-le en bonne lumière, visage dégagé.',
  },
  [KycRejectionReason.LicenceInvalid]: {
    code: 'LICENCE_INVALID',
    message: "Votre permis n'est pas valide ou ne couvre pas la catégorie requise.",
  },
  [KycRejectionReason.InsufficientProof]: {
    code: 'INSUFFICIENT_PROOF',
    message: 'Les justificatifs fournis sont insuffisants.',
  },
  [KycRejectionReason.SuspectedForgery]: {
    code: 'UNABLE_TO_VERIFY',
    message: `Nous ne pouvons pas valider votre dossier pour le moment. ${SUPPORT_HINT}`,
  },
  [KycRejectionReason.SuspectedFraud]: {
    code: 'UNABLE_TO_VERIFY',
    message: `Nous ne pouvons pas valider votre dossier pour le moment. ${SUPPORT_HINT}`,
  },
};

/** Motif montré à l'utilisateur : générique pour toute suspicion de fraude (MFC-02H §3). */
export function publicRejection(reason: KycRejectionReason): { code: string; message: string } {
  return PUBLIC_REJECTIONS[reason];
}
