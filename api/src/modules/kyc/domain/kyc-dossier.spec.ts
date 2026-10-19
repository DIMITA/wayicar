import {
  initialDossierState,
  KycDossier,
  KycDossierState,
  KycPolicy,
  KycRejectionReason,
  KycRuleError,
  publicRejection,
} from './kyc-dossier';
import { KycStatus } from './kyc-status';

const policy: KycPolicy = {
  maxRejectionsBeforeFinal: 3,
  maxAppeals: 1,
  appealWindowDays: 30,
  maxSelfieFailures: 3,
  selfieFailureLockHours: 24,
};
const now = new Date('2026-10-19T10:00:00Z');
const later = (days: number) => new Date(now.getTime() + days * 86_400_000);

const dossier = (overrides: Partial<KycDossierState> = {}) =>
  KycDossier.restore({ ...initialDossierState(), ...overrides }, policy);

const ruleCode = (action: () => unknown) => {
  try {
    action();
  } catch (error) {
    if (error instanceof KycRuleError) return error.code;
    throw error;
  }
  return null;
};

describe('KycDossier', () => {
  describe('soumission', () => {
    it('passe de Non commencé à En cours puis en revue manuelle (KYC manuel, phase 1)', () => {
      const file = dossier();
      expect(file.startReview(now)).toEqual({
        from: KycStatus.NotStarted,
        to: KycStatus.InProgress,
      });
      expect(file.route(KycStatus.ManualReview)).toEqual({
        from: KycStatus.InProgress,
        to: KycStatus.ManualReview,
      });
    });

    it('refuse une nouvelle soumission pendant une revue', () => {
      expect(ruleCode(() => dossier({ status: KycStatus.ManualReview }).startReview(now))).toBe(
        'KYC_TRANSITION_FORBIDDEN',
      );
    });

    it('bloque temporairement le parcours après trop d’échecs de selfie (MFC-02C §6)', () => {
      const file = dossier({ status: KycStatus.Rejected, lockedUntil: later(1) });
      expect(ruleCode(() => file.startReview(now))).toBe('KYC_TEMPORARILY_LOCKED');
      expect(file.startReview(later(2)).to).toBe(KycStatus.InProgress);
    });
  });

  describe('décision', () => {
    it('valide un dossier en revue et fixe sa date d’expiration', () => {
      const file = dossier({ status: KycStatus.ManualReview, rejectionReason: null });
      expect(file.approve('2030-01-01', now).to).toBe(KycStatus.Verified);
      expect(file.snapshot()).toMatchObject({ verifiedAt: now, expiresOn: '2030-01-01' });
    });

    it('refuse un dossier, compte le refus et date le refus', () => {
      const file = dossier({ status: KycStatus.ManualReview });
      expect(file.reject(KycRejectionReason.DocumentUnreadable, now).to).toBe(KycStatus.Rejected);
      expect(file.snapshot()).toMatchObject({
        rejectionCount: 1,
        lastRejectedAt: now,
        rejectionReason: KycRejectionReason.DocumentUnreadable,
      });
    });

    it('prononce un refus définitif au-delà du nombre de refus autorisé', () => {
      const file = dossier({ status: KycStatus.ManualReview, rejectionCount: 2 });
      expect(file.reject(KycRejectionReason.IdentityMismatch, now).to).toBe(
        KycStatus.RejectedFinal,
      );
    });

    it('prononce un refus définitif sur demande de l’administrateur', () => {
      const file = dossier({ status: KycStatus.ManualReview });
      expect(file.reject(KycRejectionReason.SuspectedFraud, now, { final: true }).to).toBe(
        KycStatus.RejectedFinal,
      );
    });

    it('verrouille le parcours au 3e échec biométrique et remet le compteur à zéro', () => {
      const file = dossier({ status: KycStatus.ManualReview, selfieFailureCount: 2 });
      file.reject(KycRejectionReason.BiometricFailure, now);
      expect(file.snapshot()).toMatchObject({
        selfieFailureCount: 0,
        lockedUntil: new Date('2026-10-20T10:00:00Z'),
      });
    });

    it('compte une nouvelle capture de selfie demandée comme un échec', () => {
      const file = dossier({ status: KycStatus.ManualReview });
      expect(file.requestInformation({ selfieRetake: true }, now).to).toBe(KycStatus.InfoRequired);
      expect(file.snapshot().selfieFailureCount).toBe(1);
    });

    it("ne décide pas d'un dossier qui n'est pas en revue", () => {
      expect(ruleCode(() => dossier({ status: KycStatus.InProgress }).approve(null, now))).toBe(
        'KYC_TRANSITION_FORBIDDEN',
      );
    });
  });

  describe('recours (MFC-02H)', () => {
    const rejected = (overrides: Partial<KycDossierState> = {}) =>
      dossier({ status: KycStatus.Rejected, rejectionCount: 1, lastRejectedAt: now, ...overrides });

    it('ouvre un recours après un refus', () => {
      const file = rejected();
      expect(file.appeal(later(3)).to).toBe(KycStatus.AppealPending);
      expect(file.snapshot().appealCount).toBe(1);
    });

    it('limite le nombre de recours', () => {
      expect(ruleCode(() => rejected({ appealCount: 1 }).appeal(later(1)))).toBe(
        'KYC_APPEAL_LIMIT_REACHED',
      );
    });

    it('limite le recours dans le temps', () => {
      expect(ruleCode(() => rejected().appeal(later(31)))).toBe('KYC_APPEAL_WINDOW_CLOSED');
    });

    it('donne la date limite du recours', () => {
      expect(rejected().appealDeadline()).toEqual(later(30));
      expect(rejected({ appealCount: 1 }).appealDeadline()).toBeNull();
    });

    it('clôture un dossier refusé en refus définitif', () => {
      expect(rejected().close().to).toBe(KycStatus.RejectedFinal);
    });
  });

  describe('cycle de vie après validation', () => {
    const verified = (overrides: Partial<KycDossierState> = {}) =>
      dossier({ status: KycStatus.Verified, expiresOn: '2027-01-31', ...overrides });

    it('suspend, réactive et révoque un KYC validé', () => {
      const file = verified();
      expect(file.suspend().to).toBe(KycStatus.Suspended);
      expect(file.reactivate().to).toBe(KycStatus.Verified);
      expect(file.revoke().to).toBe(KycStatus.Revoked);
    });

    it("expire le dossier le lendemain de l'expiration du premier document", () => {
      expect(verified().expireIfDue('2027-01-31')).toBeNull();
      expect(verified().expireIfDue('2027-02-01')).toEqual({
        from: KycStatus.Verified,
        to: KycStatus.Expired,
      });
    });

    it('relance une seule fois avant expiration', () => {
      expect(verified().needsExpiryReminder('2026-12-31', 30)).toBe(false);
      expect(verified().needsExpiryReminder('2027-01-01', 30)).toBe(true);
      expect(verified({ expiryReminderSentAt: now }).needsExpiryReminder('2027-01-01', 30)).toBe(
        false,
      );
    });

    it('permet un nouveau parcours après révocation ou expiration', () => {
      expect(dossier({ status: KycStatus.Revoked }).startReview(now).to).toBe(KycStatus.InProgress);
      expect(dossier({ status: KycStatus.Expired }).startReview(now).to).toBe(KycStatus.InProgress);
    });
  });
});

describe('publicRejection', () => {
  it('donne un motif détaillé pour un document illisible', () => {
    expect(publicRejection(KycRejectionReason.DocumentUnreadable).code).toBe('DOCUMENT_UNREADABLE');
  });

  it('ne révèle jamais une suspicion de fraude ou de falsification', () => {
    for (const reason of [KycRejectionReason.SuspectedFraud, KycRejectionReason.SuspectedForgery]) {
      const shown = publicRejection(reason);
      expect(shown.code).toBe('UNABLE_TO_VERIFY');
      expect(shown.message).not.toMatch(/fraude|falsifi/i);
    }
  });
});
