import { InspectionZone } from './inspection-checklist';
import {
  assertDamage,
  claimDeadline,
  ClaimStatus,
  DamageInput,
  DamageSeverity,
  DamageType,
  respondToClaim,
} from './damage';
import { InspectionParty } from './inspection-signing';
import { ruleCode } from './rule-code.spec-helper';

const scratch: DamageInput = {
  phase: 'CHECK_OUT',
  party: InspectionParty.Owner,
  type: DamageType.ScratchDent,
  severity: DamageSeverity.Minor,
  zone: InspectionZone.Rear,
  mediaCount: 2,
  estimatedAmount: 45_000,
  existing: [],
  maxAmount: 5_000_000,
};

describe('Déclaration d’un dommage (MFC-08E §6, §8)', () => {
  it('le propriétaire chiffre un dommage constaté au retour (écran 27)', () => {
    expect(ruleCode(() => assertDamage(scratch))).toBeNull();
  });

  it('un dommage sans photo n’est pas recevable', () => {
    expect(ruleCode(() => assertDamage({ ...scratch, mediaCount: 0 }))).toBe(
      'DAMAGE_EVIDENCE_REQUIRED',
    );
  });

  it('au départ, un dommage existant se note sans montant : il ne sera pas reproché au retour', () => {
    expect(
      ruleCode(() => assertDamage({ ...scratch, phase: 'CHECK_IN', estimatedAmount: null })),
    ).toBeNull();
    expect(ruleCode(() => assertDamage({ ...scratch, phase: 'CHECK_IN' }))).toBe(
      'DAMAGE_AMOUNT_NOT_ALLOWED',
    );
  });

  it('seul le propriétaire chiffre un dommage', () => {
    expect(ruleCode(() => assertDamage({ ...scratch, party: InspectionParty.Renter }))).toBe(
      'DAMAGE_AMOUNT_NOT_ALLOWED',
    );
    expect(
      ruleCode(() =>
        assertDamage({ ...scratch, party: InspectionParty.Renter, estimatedAmount: null }),
      ),
    ).toBeNull();
  });

  it.each([-1, 12.5, 5_000_001])('montant invalide (%d)', (estimatedAmount) => {
    expect(ruleCode(() => assertDamage({ ...scratch, estimatedAmount }))).toBe(
      'DAMAGE_AMOUNT_INVALID',
    );
  });

  it('même type de dommage sur la même zone : doublon', () => {
    expect(
      ruleCode(() =>
        assertDamage({
          ...scratch,
          existing: [{ zone: InspectionZone.Rear, type: DamageType.ScratchDent }],
        }),
      ),
    ).toBe('DAMAGE_DUPLICATE');
    expect(
      ruleCode(() =>
        assertDamage({
          ...scratch,
          existing: [{ zone: InspectionZone.Front, type: DamageType.ScratchDent }],
        }),
      ),
    ).toBeNull();
  });
});

describe('Réponse du locataire aux frais du retour (écrans 26 et 27, D-056)', () => {
  const createdAt = new Date('2026-10-18T19:12:00Z');
  const deadline = claimDeadline(createdAt, 48);
  const before = new Date('2026-10-19T10:00:00Z');

  it('le délai court à partir de la demande', () => {
    expect(deadline).toEqual(new Date('2026-10-20T19:12:00Z'));
  });

  it('accepter ou contester avant l’échéance', () => {
    expect(respondToClaim(ClaimStatus.PendingResponse, 'ACCEPT', before, deadline)).toBe(
      ClaimStatus.Accepted,
    );
    expect(respondToClaim(ClaimStatus.PendingResponse, 'CONTEST', before, deadline)).toBe(
      ClaimStatus.Contested,
    );
  });

  it('après l’échéance, le locataire ne répond plus ; la retenue s’applique', () => {
    expect(
      ruleCode(() => respondToClaim(ClaimStatus.PendingResponse, 'ACCEPT', deadline, deadline)),
    ).toBe('CLAIM_RESPONSE_CLOSED');
    expect(respondToClaim(ClaimStatus.PendingResponse, 'EXPIRE', deadline, deadline)).toBe(
      ClaimStatus.Expired,
    );
  });

  it('l’échéance ne s’applique pas avant l’heure', () => {
    expect(
      ruleCode(() => respondToClaim(ClaimStatus.PendingResponse, 'EXPIRE', before, deadline)),
    ).toBe('CLAIM_RESPONSE_OPEN');
  });

  it.each([ClaimStatus.Accepted, ClaimStatus.Contested, ClaimStatus.Expired])(
    'une demande %s n’attend plus de réponse',
    (status) => {
      expect(ruleCode(() => respondToClaim(status, 'ACCEPT', before, deadline))).toBe(
        'CLAIM_NOT_PENDING',
      );
    },
  );
});
