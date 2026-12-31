export enum ReferralStatus {
  /** Code saisi, conditions pas encore remplies. */
  Pending = 'PENDING',
  /** Conditions remplies mais appareil partagé avec le parrain : une personne décide. */
  Review = 'REVIEW',
  Rewarded = 'REWARDED',
  Rejected = 'REJECTED',
  Expired = 'EXPIRED',
}

export interface ReferralFacts {
  now: Date;
  expiresAt: Date;
  refereeVerified: boolean;
  /** Première location terminée avec une autre personne que le parrain. */
  qualifyingBookingId: string | null;
  sharedDevice: boolean;
}

/** Suite à donner à un parrainage en attente (WF-37). */
export function nextReferralStatus(facts: ReferralFacts): ReferralStatus {
  if (facts.refereeVerified && facts.qualifyingBookingId) {
    return facts.sharedDevice ? ReferralStatus.Review : ReferralStatus.Rewarded;
  }
  return facts.now >= facts.expiresAt ? ReferralStatus.Expired : ReferralStatus.Pending;
}

/** Au-delà du plafond annuel, le filleul garde son avantage ; le parrain ne reçoit plus rien. */
export function rewardsFor(
  referral: { referrerAmount: number; refereeAmount: number },
  rewardedThisYear: number,
  maxPerYear: number,
) {
  return {
    referrer: rewardedThisYear < maxPerYear ? referral.referrerAmount : 0,
    referee: referral.refereeAmount,
  };
}

/** Codes dictés au téléphone : casse, espaces et tirets ignorés. */
export const normalizeCode = (raw: string) => raw.toUpperCase().replace(/[\s-]/g, '');
