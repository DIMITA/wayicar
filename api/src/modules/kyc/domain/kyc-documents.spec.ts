import {
  checkDocumentDates,
  detectAnomalies,
  dossierExpiry,
  hasRequiredLicenceCategory,
  IdentityDocumentKind,
  KycDocumentStatus,
  KycDocumentType,
  namesMatch,
  requiredDocumentsFor,
  requiredSides,
  submissionGaps,
} from './kyc-documents';

const today = '2026-10-19';

describe('requiredSides', () => {
  it('exige le recto et le verso de la CNI et de la carte de séjour (MFC-02A §3)', () => {
    expect(requiredSides(KycDocumentType.Identity, IdentityDocumentKind.NationalId)).toEqual([
      'FRONT',
      'BACK',
    ]);
    expect(requiredSides(KycDocumentType.Identity, IdentityDocumentKind.ResidencePermit)).toEqual([
      'FRONT',
      'BACK',
    ]);
  });

  it('se contente de la page principale du passeport', () => {
    expect(requiredSides(KycDocumentType.Identity, IdentityDocumentKind.Passport)).toEqual([
      'FRONT',
    ]);
  });

  it('exige les deux faces du permis (MFC-02B §3)', () => {
    expect(requiredSides(KycDocumentType.DrivingLicence)).toEqual(['FRONT', 'BACK']);
  });

  it('attend une seule image pour le selfie', () => {
    expect(requiredSides(KycDocumentType.Selfie)).toEqual(['FRONT']);
  });
});

describe('checkDocumentDates', () => {
  it('accepte un document en cours de validité', () => {
    expect(
      checkDocumentDates({ issueDate: '2020-01-10', expiryDate: '2030-01-09' }, today),
    ).toEqual([]);
  });

  it('refuse un document expiré', () => {
    expect(
      checkDocumentDates({ issueDate: '2015-01-10', expiryDate: '2025-01-09' }, today),
    ).toEqual(['EXPIRED']);
  });

  it("accepte un document qui expire aujourd'hui", () => {
    expect(checkDocumentDates({ issueDate: null, expiryDate: today }, today)).toEqual([]);
  });

  it('refuse une date de délivrance future ou postérieure à l’expiration', () => {
    expect(
      checkDocumentDates({ issueDate: '2027-01-01', expiryDate: '2030-01-01' }, today),
    ).toEqual(['ISSUED_IN_FUTURE']);
    expect(
      checkDocumentDates({ issueDate: '2026-01-01', expiryDate: '2025-12-31' }, today),
    ).toEqual(expect.arrayContaining(['ISSUED_AFTER_EXPIRY']));
  });
});

describe('hasRequiredLicenceCategory', () => {
  it('exige la catégorie B pour une voiture particulière (MFC-02B §6)', () => {
    expect(hasRequiredLicenceCategory(['A', 'B'], ['B'])).toBe(true);
    expect(hasRequiredLicenceCategory(['A', 'C'], ['B'])).toBe(false);
  });

  it('ignore la casse et les espaces', () => {
    expect(hasRequiredLicenceCategory([' b '], ['B'])).toBe(true);
  });
});

describe('requiredDocumentsFor', () => {
  const policy = {
    driver: [KycDocumentType.Identity, KycDocumentType.DrivingLicence, KycDocumentType.Selfie],
    owner: [KycDocumentType.Identity, KycDocumentType.Selfie],
  };

  it('exige le permis du conducteur', () => {
    expect(requiredDocumentsFor(['DRIVER'], policy)).toEqual(policy.driver);
  });

  it("n'exige pas le permis d'un propriétaire seul", () => {
    expect(requiredDocumentsFor(['OWNER'], policy)).toEqual(policy.owner);
  });

  it('fusionne les exigences des deux rôles sans doublon', () => {
    expect(requiredDocumentsFor(['OWNER', 'DRIVER'], policy)).toEqual(policy.driver);
  });

  it('applique le minimum propriétaire à un compte sans rôle conducteur ni propriétaire', () => {
    expect(requiredDocumentsFor(['SUPPORT'], policy)).toEqual(policy.owner);
  });
});

describe('submissionGaps', () => {
  const doc = (type: KycDocumentType, status: KycDocumentStatus, expiryDate: string | null) => ({
    type,
    status,
    expiryDate,
  });
  const required = [KycDocumentType.Identity, KycDocumentType.Selfie];

  it('ne relève rien pour un dossier complet', () => {
    const gaps = submissionGaps(
      [
        doc(KycDocumentType.Identity, KycDocumentStatus.Draft, '2030-01-01'),
        doc(KycDocumentType.Selfie, KycDocumentStatus.Accepted, null),
      ],
      required,
      today,
    );
    expect(gaps).toEqual({ missing: [], expired: [], toReplace: [] });
  });

  it('liste les documents absents, expirés ou à remplacer', () => {
    const gaps = submissionGaps(
      [
        doc(KycDocumentType.Identity, KycDocumentStatus.Accepted, '2026-10-18'),
        doc(KycDocumentType.Selfie, KycDocumentStatus.Rejected, null),
      ],
      [...required, KycDocumentType.DrivingLicence],
      today,
    );
    expect(gaps).toEqual({
      missing: [KycDocumentType.DrivingLicence],
      expired: [KycDocumentType.Identity],
      toReplace: [KycDocumentType.Selfie],
    });
  });
});

describe('namesMatch', () => {
  it('ignore la casse, les accents et l’ordre des noms', () => {
    expect(
      namesMatch({ firstName: 'Awa', lastName: 'Koné' }, { firstName: 'KONE', lastName: 'awa' }),
    ).toBe(true);
  });

  it('tolère un prénom composé saisi avec un tiret', () => {
    expect(
      namesMatch(
        { firstName: 'Marie-Claire', lastName: 'Dossou' },
        { firstName: 'Marie Claire', lastName: 'DOSSOU' },
      ),
    ).toBe(true);
  });

  it('détecte un nom différent', () => {
    expect(
      namesMatch({ firstName: 'Awa', lastName: 'Koné' }, { firstName: 'Awa', lastName: 'Diallo' }),
    ).toBe(false);
  });
});

describe('detectAnomalies', () => {
  const profile = { firstName: 'Awa', lastName: 'Koné', birthDate: '1990-04-12' };
  const identity = { firstName: 'AWA', lastName: 'KONE', birthDate: '1990-04-12' };

  it('ne signale rien quand tout concorde', () => {
    expect(
      detectAnomalies({ profile, identity, licence: identity, duplicateDocument: false }),
    ).toEqual([]);
  });

  it('signale les incohérences au relecteur sans refuser (WF-04 : nom incohérent → revue)', () => {
    expect(
      detectAnomalies({
        profile: { ...profile, birthDate: '1991-01-01' },
        identity: { ...identity, lastName: 'Diallo' },
        licence: { firstName: 'Awa', lastName: 'Koné' },
        duplicateDocument: true,
      }),
    ).toEqual([
      'NAME_MISMATCH_PROFILE',
      'BIRTH_DATE_MISMATCH_PROFILE',
      'NAME_MISMATCH_LICENCE',
      'DUPLICATE_DOCUMENT',
    ]);
  });

  it("ignore la date de naissance absente du profil et l'absence de permis", () => {
    expect(
      detectAnomalies({
        profile: { ...profile, birthDate: null },
        identity,
        licence: null,
        duplicateDocument: false,
      }),
    ).toEqual([]);
  });
});

describe('dossierExpiry', () => {
  it('retient la date d’expiration la plus proche', () => {
    expect(dossierExpiry(['2031-05-01', null, '2029-02-03'])).toBe('2029-02-03');
  });

  it('renvoie null sans date', () => {
    expect(dossierExpiry([null])).toBeNull();
  });
});
