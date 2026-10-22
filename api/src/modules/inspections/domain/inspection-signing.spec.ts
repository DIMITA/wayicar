import {
  afterEdit,
  assertEditable,
  InspectionParty,
  InspectionStatus,
  refuse,
  sign,
  SigningState,
} from './inspection-signing';
import { ruleCode } from './rule-code.spec-helper';

const { Renter, Owner } = InspectionParty;
const draft: SigningState = { status: InspectionStatus.Draft, version: 3, signedBy: [] };

describe('Signature des parties (MFC-08A §5-7, MFC-08B §5-7)', () => {
  it('la première signature met l’état des lieux en attente de l’autre partie', () => {
    const result = sign(draft, { party: Owner, version: 3, missing: [] });
    expect(result).toEqual({
      status: InspectionStatus.PendingSignatures,
      version: 3,
      signedBy: [Owner],
    });
  });

  it('la seconde signature le valide', () => {
    const first = sign(draft, { party: Owner, version: 3, missing: [] });
    expect(sign(first, { party: Renter, version: 3, missing: [] }).status).toBe(
      InspectionStatus.Validated,
    );
  });

  it('refuse de signer un état des lieux incomplet', () => {
    expect(
      ruleCode(() => sign(draft, { party: Owner, version: 3, missing: ['PHOTO_INTERIOR'] })),
    ).toBe('INSPECTION_INCOMPLETE');
  });

  it('refuse de signer une autre version que celle affichée', () => {
    expect(ruleCode(() => sign(draft, { party: Owner, version: 2, missing: [] }))).toBe(
      'INSPECTION_VERSION_CHANGED',
    );
  });

  it('une partie ne signe qu’une fois', () => {
    const first = sign(draft, { party: Owner, version: 3, missing: [] });
    expect(ruleCode(() => sign(first, { party: Owner, version: 3, missing: [] }))).toBe(
      'INSPECTION_ALREADY_SIGNED',
    );
  });

  it.each([InspectionStatus.Validated, InspectionStatus.Archived, InspectionStatus.Disputed])(
    'un état des lieux %s ne se signe plus',
    (status) => {
      expect(
        ruleCode(() => sign({ ...draft, status }, { party: Owner, version: 3, missing: [] })),
      ).toBe('INSPECTION_LOCKED');
    },
  );
});

describe('Modification avant validation', () => {
  it('toute modification crée une nouvelle version et efface les signatures', () => {
    const signed: SigningState = {
      status: InspectionStatus.PendingSignatures,
      version: 3,
      signedBy: [Owner],
    };
    expect(afterEdit(signed)).toEqual({ status: InspectionStatus.Draft, version: 4, signedBy: [] });
  });

  it('après validation, l’état des lieux est immuable (MFC-08 §6)', () => {
    for (const status of [
      InspectionStatus.Validated,
      InspectionStatus.Archived,
      InspectionStatus.Disputed,
    ]) {
      expect(ruleCode(() => assertEditable(status))).toBe('INSPECTION_LOCKED');
    }
    expect(ruleCode(() => assertEditable(InspectionStatus.Refused))).toBeNull();
  });

  it('un refus de validation efface les signatures et rouvre la saisie', () => {
    const signed: SigningState = {
      status: InspectionStatus.PendingSignatures,
      version: 3,
      signedBy: [Owner],
    };
    expect(refuse(signed)).toEqual({
      status: InspectionStatus.Refused,
      version: 3,
      signedBy: [],
    });
  });
});
