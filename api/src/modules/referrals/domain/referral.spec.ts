import { nextReferralStatus, normalizeCode, ReferralStatus, rewardsFor } from './referral';

const facts = {
  now: new Date('2026-06-01T00:00:00Z'),
  expiresAt: new Date('2026-12-01T00:00:00Z'),
  refereeVerified: true,
  qualifyingBookingId: 'b1',
  sharedDevice: false,
};

describe('parrainage (WF-37)', () => {
  it('récompense quand le filleul est vérifié et a terminé une location', () => {
    expect(nextReferralStatus(facts)).toBe(ReferralStatus.Rewarded);
  });

  it.each([{ refereeVerified: false }, { qualifyingBookingId: null }])(
    'attend tant qu’une condition manque : %p',
    (missing) => {
      expect(nextReferralStatus({ ...facts, ...missing })).toBe(ReferralStatus.Pending);
    },
  );

  it('expire sans récompense', () => {
    const late = { ...facts, qualifyingBookingId: null, now: facts.expiresAt };
    expect(nextReferralStatus(late)).toBe(ReferralStatus.Expired);
  });

  it('un appareil partagé passe en revue, jamais en refus automatique', () => {
    expect(nextReferralStatus({ ...facts, sharedDevice: true })).toBe(ReferralStatus.Review);
  });

  it('au plafond, seul le filleul est récompensé', () => {
    const referral = { referrerAmount: 5_000, refereeAmount: 2_000 };
    expect(rewardsFor(referral, 19, 20)).toEqual({ referrer: 5_000, referee: 2_000 });
    expect(rewardsFor(referral, 20, 20)).toEqual({ referrer: 0, referee: 2_000 });
  });

  it('accepte un code dicté', () => {
    expect(normalizeCode(' abcd-2345 ')).toBe('ABCD2345');
  });
});
