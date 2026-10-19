import {
  canStartReview,
  canTransition,
  grantsVerifiedAccess,
  isIdentityLocked,
  KycStatus,
} from './kyc-status';

describe('canTransition (MFC-02G §6, MFC-02H §7)', () => {
  const allowed: [KycStatus, KycStatus][] = [
    [KycStatus.NotStarted, KycStatus.InProgress],
    [KycStatus.InProgress, KycStatus.InfoRequired],
    [KycStatus.InProgress, KycStatus.ManualReview],
    [KycStatus.InProgress, KycStatus.Verified],
    [KycStatus.ManualReview, KycStatus.Verified],
    [KycStatus.ManualReview, KycStatus.Rejected],
    [KycStatus.Verified, KycStatus.Expired],
    [KycStatus.Verified, KycStatus.Suspended],
    [KycStatus.Verified, KycStatus.Revoked],
    [KycStatus.Rejected, KycStatus.InProgress],
    [KycStatus.Rejected, KycStatus.AppealPending],
    [KycStatus.AppealPending, KycStatus.Verified],
    [KycStatus.AppealPending, KycStatus.Rejected],
    [KycStatus.InfoRequired, KycStatus.InProgress],
    [KycStatus.Expired, KycStatus.InProgress],
    [KycStatus.Revoked, KycStatus.InProgress],
    [KycStatus.Suspended, KycStatus.Verified],
  ];

  it.each(allowed)('autorise %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  const forbidden: [KycStatus, KycStatus][] = [
    [KycStatus.NotStarted, KycStatus.Verified],
    [KycStatus.InProgress, KycStatus.Rejected],
    [KycStatus.Rejected, KycStatus.Verified],
    [KycStatus.Expired, KycStatus.Verified],
    [KycStatus.Revoked, KycStatus.Verified],
    [KycStatus.Suspended, KycStatus.Revoked],
    [KycStatus.Verified, KycStatus.InProgress],
  ];

  it.each(forbidden)('interdit %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });

  it("n'autorise aucune sortie d'un refus définitif", () => {
    for (const to of Object.values(KycStatus)) {
      expect(canTransition(KycStatus.RejectedFinal, to)).toBe(false);
    }
  });

  it('interdit de rester sur le même statut', () => {
    expect(canTransition(KycStatus.Verified, KycStatus.Verified)).toBe(false);
  });
});

describe('canStartReview', () => {
  it.each([
    KycStatus.NotStarted,
    KycStatus.InfoRequired,
    KycStatus.Rejected,
    KycStatus.Expired,
    KycStatus.Revoked,
  ])('permet une soumission depuis %s', (status) => {
    expect(canStartReview(status)).toBe(true);
  });

  it.each([
    KycStatus.InProgress,
    KycStatus.ManualReview,
    KycStatus.AppealPending,
    KycStatus.Verified,
    KycStatus.Suspended,
    KycStatus.RejectedFinal,
  ])('bloque une soumission depuis %s', (status) => {
    expect(canStartReview(status)).toBe(false);
  });
});

describe('grantsVerifiedAccess', () => {
  it("n'ouvre les fonctionnalités qu'au statut Validé", () => {
    const granting = Object.values(KycStatus).filter(grantsVerifiedAccess);
    expect(granting).toEqual([KycStatus.Verified]);
  });
});

describe('isIdentityLocked', () => {
  it("verrouille l'identité pendant la revue et après validation", () => {
    expect(isIdentityLocked(KycStatus.ManualReview)).toBe(true);
    expect(isIdentityLocked(KycStatus.Verified)).toBe(true);
    expect(isIdentityLocked(KycStatus.Suspended)).toBe(true);
  });

  it("laisse l'identité modifiable tant que rien n'est transmis ou après un refus", () => {
    expect(isIdentityLocked(KycStatus.NotStarted)).toBe(false);
    expect(isIdentityLocked(KycStatus.Rejected)).toBe(false);
    expect(isIdentityLocked(KycStatus.Revoked)).toBe(false);
  });
});
