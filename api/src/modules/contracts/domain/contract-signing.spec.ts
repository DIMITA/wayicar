import { ContractAction, ContractStatus } from './contract-status';
import {
  assertAwaitingSignature,
  assertCanSign,
  ContractParty,
  missingSigners,
  signatureAction,
  SignAttempt,
} from './contract-signing';
import { ruleCode } from './rule-code.spec-helper';

const HASH = 'a'.repeat(64);

const attempt = (overrides: Partial<SignAttempt> = {}): SignAttempt => ({
  status: ContractStatus.ToSign,
  party: ContractParty.Renter,
  signedParties: [],
  documentSha256: HASH,
  presentedSha256: HASH,
  consent: true,
  ...overrides,
});

describe('Signature électronique simple (MFC-07B §8, §10)', () => {
  it('accepte la signature de la version active, consentement donné', () => {
    expect(ruleCode(() => assertCanSign(attempt()))).toBeNull();
    expect(
      ruleCode(() =>
        assertCanSign(
          attempt({
            status: ContractStatus.PartiallySigned,
            party: ContractParty.Owner,
            signedParties: [ContractParty.Renter],
          }),
        ),
      ),
    ).toBeNull();
  });

  it.each([
    [ContractStatus.Superseded, 'CONTRACT_VERSION_OBSOLETE'],
    [ContractStatus.Expired, 'CONTRACT_SIGNATURE_EXPIRED'],
    [ContractStatus.Refused, 'CONTRACT_NOT_SIGNABLE'],
    [ContractStatus.Cancelled, 'CONTRACT_NOT_SIGNABLE'],
    [ContractStatus.Signed, 'CONTRACT_ALREADY_SIGNED'],
    [ContractStatus.Archived, 'CONTRACT_ALREADY_SIGNED'],
  ])('un document %s ne se signe pas (%s)', (status, code) => {
    expect(ruleCode(() => assertCanSign(attempt({ status })))).toBe(code);
  });

  it('une partie ne signe qu’une fois', () => {
    expect(
      ruleCode(() =>
        assertCanSign(
          attempt({
            status: ContractStatus.PartiallySigned,
            signedParties: [ContractParty.Renter],
          }),
        ),
      ),
    ).toBe('CONTRACT_ALREADY_SIGNED');
  });

  it('exige un consentement explicite (case cochée)', () => {
    expect(ruleCode(() => assertCanSign(attempt({ consent: false })))).toBe(
      'CONTRACT_CONSENT_REQUIRED',
    );
  });

  it('chaque signature porte sur la version présentée : une autre empreinte est refusée', () => {
    expect(ruleCode(() => assertCanSign(attempt({ presentedSha256: 'b'.repeat(64) })))).toBe(
      'CONTRACT_DOCUMENT_MISMATCH',
    );
  });

  it('le contrat n’est signé qu’avec toutes les signatures obligatoires (MFC-07B §8)', () => {
    expect(signatureAction([ContractParty.Renter])).toBe(ContractAction.SignPartially);
    expect(signatureAction([ContractParty.Owner])).toBe(ContractAction.SignPartially);
    expect(signatureAction([ContractParty.Owner, ContractParty.Renter])).toBe(
      ContractAction.SignFully,
    );
  });

  it('liste les signataires attendus', () => {
    expect(missingSigners([])).toEqual([ContractParty.Renter, ContractParty.Owner]);
    expect(missingSigners([ContractParty.Renter])).toEqual([ContractParty.Owner]);
    expect(missingSigners([ContractParty.Renter, ContractParty.Owner])).toEqual([]);
  });

  describe('refus de signature (MFC-07B §7)', () => {
    it('possible tant que la partie n’a pas signé', () => {
      expect(
        ruleCode(() => assertAwaitingSignature(ContractStatus.ToSign, ContractParty.Owner, [])),
      ).toBe(null);
      expect(
        ruleCode(() =>
          assertAwaitingSignature(ContractStatus.PartiallySigned, ContractParty.Owner, [
            ContractParty.Renter,
          ]),
        ),
      ).toBeNull();
    });

    it('impossible après sa propre signature ou sur un document clos', () => {
      expect(
        ruleCode(() =>
          assertAwaitingSignature(ContractStatus.PartiallySigned, ContractParty.Renter, [
            ContractParty.Renter,
          ]),
        ),
      ).toBe('CONTRACT_ALREADY_SIGNED');
      expect(
        ruleCode(() => assertAwaitingSignature(ContractStatus.Archived, ContractParty.Renter, [])),
      ).toBe('CONTRACT_ALREADY_SIGNED');
      expect(
        ruleCode(() =>
          assertAwaitingSignature(ContractStatus.Superseded, ContractParty.Renter, []),
        ),
      ).toBe('CONTRACT_VERSION_OBSOLETE');
      expect(
        ruleCode(() => assertAwaitingSignature(ContractStatus.Expired, ContractParty.Renter, [])),
      ).toBe('CONTRACT_SIGNATURE_EXPIRED');
    });
  });
});
