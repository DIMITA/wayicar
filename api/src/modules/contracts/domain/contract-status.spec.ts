import {
  ContractAction,
  ContractStatus,
  effectiveStatus,
  isActiveVersion,
  isPendingSignature,
  isSigned,
  nextContractStatus,
} from './contract-status';
import { ruleCode } from './rule-code.spec-helper';

const S = ContractStatus;
const A = ContractAction;

describe('Machine d’état d’un document contractuel (MFC-07A §7, MFC-07B §9, MFC-07C §7)', () => {
  describe('transitions autorisées', () => {
    it.each([
      [S.ToSign, A.SignPartially, S.PartiallySigned],
      [S.ToSign, A.SignFully, S.Signed],
      [S.PartiallySigned, A.SignFully, S.Signed],
      [S.Signed, A.Archive, S.Archived],
      [S.ToSign, A.Refuse, S.Refused],
      [S.PartiallySigned, A.Refuse, S.Refused],
      [S.ToSign, A.Expire, S.Expired],
      [S.PartiallySigned, A.Expire, S.Expired],
      [S.ToSign, A.Cancel, S.Cancelled],
      [S.PartiallySigned, A.Cancel, S.Cancelled],
      [S.ToSign, A.Supersede, S.Superseded],
      [S.PartiallySigned, A.Supersede, S.Superseded],
      [S.Refused, A.Supersede, S.Superseded],
      [S.Expired, A.Supersede, S.Superseded],
    ])('%s --%s--> %s', (from, action, to) => {
      expect(nextContractStatus(from, action)).toBe(to);
    });
  });

  describe('un document signé est immuable (MFC-07 §6, RG-DOC-02)', () => {
    it.each([A.Refuse, A.Expire, A.Cancel, A.Supersede, A.SignPartially, A.SignFully])(
      'SIGNED refuse %s',
      (action) => {
        expect(ruleCode(() => nextContractStatus(S.Signed, action))).toBe(
          'CONTRACT_TRANSITION_FORBIDDEN',
        );
      },
    );

    it.each(Object.values(A))('ARCHIVED refuse %s', (action) => {
      expect(ruleCode(() => nextContractStatus(S.Archived, action))).toBe(
        'CONTRACT_TRANSITION_FORBIDDEN',
      );
    });
  });

  it.each([
    [S.Superseded, A.SignFully],
    [S.Cancelled, A.Supersede],
    [S.Refused, A.SignFully],
    [S.Expired, A.SignPartially],
    [S.ToSign, A.Archive],
  ])('%s refuse %s', (from, action) => {
    expect(ruleCode(() => nextContractStatus(from, action))).toBe('CONTRACT_TRANSITION_FORBIDDEN');
  });

  describe('échéance de signature appliquée à la lecture (MFC-07B §7)', () => {
    const deadline = new Date('2026-11-02T09:00:00Z');

    it('un document en attente dont le délai est dépassé apparaît expiré', () => {
      const after = new Date('2026-11-02T09:00:00Z');
      expect(effectiveStatus({ status: S.ToSign, signatureDeadline: deadline }, after)).toBe(
        S.Expired,
      );
      expect(
        effectiveStatus({ status: S.PartiallySigned, signatureDeadline: deadline }, after),
      ).toBe(S.Expired);
    });

    it('avant l’échéance, le statut est inchangé', () => {
      const before = new Date('2026-11-02T08:59:59Z');
      expect(effectiveStatus({ status: S.ToSign, signatureDeadline: deadline }, before)).toBe(
        S.ToSign,
      );
    });

    it('un document signé ne expire jamais', () => {
      const later = new Date('2030-01-01T00:00:00Z');
      expect(effectiveStatus({ status: S.Archived, signatureDeadline: deadline }, later)).toBe(
        S.Archived,
      );
    });
  });

  it('classe les statuts', () => {
    expect(isSigned(S.Signed)).toBe(true);
    expect(isSigned(S.Archived)).toBe(true);
    expect(isSigned(S.PartiallySigned)).toBe(false);
    expect(isPendingSignature(S.ToSign)).toBe(true);
    expect(isPendingSignature(S.PartiallySigned)).toBe(true);
    expect(isPendingSignature(S.Expired)).toBe(false);
    expect(isActiveVersion(S.Superseded)).toBe(false);
    expect(isActiveVersion(S.Expired)).toBe(true);
  });
});
