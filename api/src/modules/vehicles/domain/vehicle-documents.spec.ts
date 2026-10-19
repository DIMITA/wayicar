import {
  checkVehicleDocumentDates,
  documentGaps,
  DocumentValidity,
  documentValidity,
  holderMatches,
  requiredDocumentTypes,
  StoredVehicleDocument,
  VehicleDocumentStatus,
  VehicleDocumentType,
} from './vehicle-documents';

const T = VehicleDocumentType;
const today = '2026-10-20';

let sequence = 0;
const doc = (overrides: Partial<StoredVehicleDocument> = {}): StoredVehicleDocument => {
  sequence += 1;
  return {
    id: `doc-${sequence}`,
    type: T.Insurance,
    status: VehicleDocumentStatus.Accepted,
    expiryDate: '2027-06-30',
    createdAt: new Date(Date.UTC(2026, 0, sequence)),
    ...overrides,
  };
};

describe('documentValidity (MFC-03B §8)', () => {
  it('Absent sans document', () => {
    expect(documentValidity(null, today, 30)).toBe(DocumentValidity.Absent);
  });

  it('En analyse tant que le document n’est pas validé', () => {
    expect(documentValidity(doc({ status: VehicleDocumentStatus.InReview }), today, 30)).toBe(
      DocumentValidity.InReview,
    );
  });

  it('Validé quand l’expiration est lointaine', () => {
    expect(documentValidity(doc(), today, 30)).toBe(DocumentValidity.Valid);
  });

  it('Validé sans date d’expiration (carte grise)', () => {
    expect(documentValidity(doc({ type: T.Registration, expiryDate: null }), today, 30)).toBe(
      DocumentValidity.Valid,
    );
  });

  it('À renouveler quand l’expiration est proche', () => {
    expect(documentValidity(doc({ expiryDate: '2026-11-10' }), today, 30)).toBe(
      DocumentValidity.ToRenew,
    );
  });

  it('Expiré le lendemain de la date d’expiration', () => {
    expect(documentValidity(doc({ expiryDate: '2026-10-20' }), today, 30)).toBe(
      DocumentValidity.ToRenew,
    );
    expect(documentValidity(doc({ expiryDate: '2026-10-19' }), today, 30)).toBe(
      DocumentValidity.Expired,
    );
  });

  it('Refusé', () => {
    expect(documentValidity(doc({ status: VehicleDocumentStatus.Rejected }), today, 30)).toBe(
      DocumentValidity.Rejected,
    );
  });
});

describe('checkVehicleDocumentDates', () => {
  it('accepte des dates cohérentes', () => {
    expect(
      checkVehicleDocumentDates({ issueDate: '2026-01-01', expiryDate: '2027-01-01' }, today),
    ).toEqual([]);
  });

  it('signale un document expiré, délivré dans le futur ou après son expiration', () => {
    expect(
      checkVehicleDocumentDates({ issueDate: '2026-12-01', expiryDate: '2026-11-30' }, today),
    ).toEqual(['ISSUED_IN_FUTURE', 'ISSUED_AFTER_EXPIRY']);
    expect(checkVehicleDocumentDates({ issueDate: null, expiryDate: '2026-10-01' }, today)).toEqual(
      ['EXPIRED'],
    );
  });
});

describe('requiredDocumentTypes (MFC-02E §7)', () => {
  it('reprend la liste configurée', () => {
    expect(requiredDocumentTypes([T.Registration, T.Insurance], true)).toEqual([
      T.Registration,
      T.Insurance,
    ]);
  });

  it('exige un mandat quand le titulaire de la carte grise n’est pas le déposant', () => {
    expect(requiredDocumentTypes([T.Registration, T.Insurance], false)).toEqual([
      T.Registration,
      T.Insurance,
      T.Mandate,
    ]);
  });
});

describe('holderMatches', () => {
  it('compare le titulaire au nom du propriétaire sans tenir compte de l’ordre ni des accents', () => {
    expect(holderMatches('KONE Awa', { firstName: 'Awa', lastName: 'Koné' })).toBe(true);
    expect(holderMatches('Jean Dossou', { firstName: 'Awa', lastName: 'Koné' })).toBe(false);
  });

  it('considère un titulaire inconnu comme conforme tant que la carte grise manque', () => {
    expect(holderMatches(null, { firstName: 'Awa', lastName: 'Koné' })).toBe(true);
  });
});

describe('documentGaps (MFC-03B §7)', () => {
  const required = [T.Registration, T.Insurance];

  it('aucun manque quand les documents requis sont validés et en cours de validité', () => {
    const gaps = documentGaps(
      [doc({ type: T.Registration, expiryDate: null }), doc({ type: T.Insurance })],
      required,
      today,
    );
    expect(gaps).toEqual({ missing: [], expired: [], rejected: [], inReview: [] });
  });

  it('signale les documents absents', () => {
    expect(documentGaps([doc()], required, today).missing).toEqual([T.Registration]);
  });

  it('signale un document seulement refusé', () => {
    const gaps = documentGaps(
      [
        doc({ type: T.Registration, expiryDate: null }),
        doc({ status: VehicleDocumentStatus.Rejected }),
      ],
      required,
      today,
    );
    expect(gaps.rejected).toEqual([T.Insurance]);
  });

  it('signale un document expiré', () => {
    const gaps = documentGaps(
      [doc({ type: T.Registration, expiryDate: null }), doc({ expiryDate: '2026-09-01' })],
      required,
      today,
    );
    expect(gaps.expired).toEqual([T.Insurance]);
  });

  it('signale un document en analyse sans version validée', () => {
    const gaps = documentGaps(
      [
        doc({ type: T.Registration, expiryDate: null }),
        doc({ status: VehicleDocumentStatus.InReview }),
      ],
      required,
      today,
    );
    expect(gaps.inReview).toEqual([T.Insurance]);
  });

  it('un renouvellement en analyse ne masque pas la version validée en cours', () => {
    const gaps = documentGaps(
      [
        doc({ type: T.Registration, expiryDate: null }),
        doc(),
        doc({ status: VehicleDocumentStatus.InReview, expiryDate: '2028-06-30' }),
      ],
      required,
      today,
    );
    expect(gaps).toEqual({ missing: [], expired: [], rejected: [], inReview: [] });
  });

  it('ignore les versions remplacées', () => {
    const gaps = documentGaps(
      [doc({ type: T.Registration, status: VehicleDocumentStatus.Replaced })],
      [T.Registration],
      today,
    );
    expect(gaps.missing).toEqual([T.Registration]);
  });
});
