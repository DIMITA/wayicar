import { VehicleDocumentType } from './vehicle-documents';
import { publicationReadiness, purgeEligibility, ReadinessInput } from './vehicle-lifecycle';
import { VehicleRuleError } from './vehicle-rule-error';
import { VehicleStatus } from './vehicle-status';

const ready: ReadinessInput = {
  missingFields: [],
  technicalIssues: [],
  documents: { missing: [], expired: [], rejected: [], inReview: [] },
  photoCount: 5,
  minPhotos: 5,
};

describe('publicationReadiness (MFC-03G §4)', () => {
  it('une fiche complète peut être soumise puis publiée', () => {
    expect(publicationReadiness(ready, 'SUBMIT').ready).toBe(true);
    expect(publicationReadiness(ready, 'APPROVE').ready).toBe(true);
  });

  it('bloque une fiche incomplète et détaille les manques', () => {
    const result = publicationReadiness(
      {
        ...ready,
        missingFields: ['color'],
        documents: { ...ready.documents, missing: [VehicleDocumentType.Insurance] },
        photoCount: 2,
      },
      'SUBMIT',
    );
    expect(result).toEqual({
      ready: false,
      missingFields: ['color'],
      technicalIssues: [],
      documents: {
        missing: [VehicleDocumentType.Insurance],
        expired: [],
        rejected: [],
        inReview: [],
      },
      photos: { count: 2, min: 5 },
    });
  });

  it('accepte des documents en analyse à la soumission, pas à la publication', () => {
    const input = {
      ...ready,
      documents: { ...ready.documents, inReview: [VehicleDocumentType.Registration] },
    };
    expect(publicationReadiness(input, 'SUBMIT').ready).toBe(true);
    expect(publicationReadiness(input, 'APPROVE').ready).toBe(false);
  });

  it('bloque un document expiré ou refusé (BR-02)', () => {
    expect(
      publicationReadiness(
        { ...ready, documents: { ...ready.documents, expired: [VehicleDocumentType.Insurance] } },
        'SUBMIT',
      ).ready,
    ).toBe(false);
    expect(
      publicationReadiness(
        { ...ready, documents: { ...ready.documents, rejected: [VehicleDocumentType.Insurance] } },
        'SUBMIT',
      ).ready,
    ).toBe(false);
  });
});

describe('purgeEligibility (MFC-03I §6)', () => {
  const now = new Date('2026-10-20T10:00:00Z');
  const base = {
    status: VehicleStatus.Deleted,
    removedAt: new Date('2026-10-01T10:00:00Z'),
    hasBookingHistory: false,
    retentionDays: 3650,
    now,
  };

  it('autorise la suppression définitive d’un véhicule sans historique de location', () => {
    expect(purgeEligibility(base)).toEqual({ allowed: true, retainUntil: null });
  });

  it('impose la durée de conservation quand des locations ont eu lieu', () => {
    expect(purgeEligibility({ ...base, hasBookingHistory: true })).toEqual({
      allowed: false,
      retainUntil: new Date('2036-09-28T10:00:00Z'),
    });
  });

  it('autorise la suppression une fois la durée de conservation écoulée', () => {
    expect(purgeEligibility({ ...base, hasBookingHistory: true, retentionDays: 10 }).allowed).toBe(
      true,
    );
  });

  it('exige un véhicule archivé ou supprimé logiquement', () => {
    expect(() => purgeEligibility({ ...base, status: VehicleStatus.Published })).toThrow(
      VehicleRuleError,
    );
  });
});
