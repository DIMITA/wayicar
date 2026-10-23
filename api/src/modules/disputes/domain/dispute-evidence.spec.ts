import { DisputeStatus as S } from './dispute-status';
import {
  assertRemovable,
  assertReviewable,
  assertUpload,
  EvidenceKind as K,
  EvidenceStatus as E,
  FileFormat,
} from './dispute-evidence';
import { ruleCode } from './rule-code.spec-helper';

const limits = {
  imageMaxBytes: 15_000_000,
  videoMaxBytes: 60_000_000,
  documentMaxBytes: 10_000_000,
  maxPerDispute: 50,
};
const upload = {
  format: 'IMAGE' as FileFormat,
  kind: K.Photo as K,
  bytes: 2_000_000,
  count: 3,
  duplicate: false,
  status: S.Investigating as S,
  limits,
};
const code = (overrides: Partial<typeof upload>) =>
  ruleCode(() => assertUpload({ ...upload, ...overrides }));

describe('ajout d’une pièce (MFC-11B §4, §8)', () => {
  it('accepte une photo, une vidéo, un devis en PDF ou en photo', () => {
    expect(code({})).toBeNull();
    expect(code({ kind: K.Video, format: 'VIDEO', bytes: 50_000_000 })).toBeNull();
    expect(code({ kind: K.Invoice, format: 'PDF' })).toBeNull();
    expect(code({ kind: K.Conversation, format: 'IMAGE' })).toBeNull();
  });

  it('les contrats, états des lieux et paiements sont rattachés par la plateforme, pas téléversés', () => {
    expect(code({ kind: K.Contract, format: 'PDF' })).toBe('DISPUTE_EVIDENCE_KIND_INVALID');
    expect(code({ kind: K.Inspection })).toBe('DISPUTE_EVIDENCE_KIND_INVALID');
    expect(code({ kind: K.Payment, format: 'PDF' })).toBe('DISPUTE_EVIDENCE_KIND_INVALID');
  });

  it('refuse un fichier qui ne correspond pas au type annoncé', () => {
    expect(code({ kind: K.Photo, format: 'PDF' })).toBe('DISPUTE_EVIDENCE_FORMAT_MISMATCH');
    expect(code({ kind: K.Video, format: 'IMAGE' })).toBe('DISPUTE_EVIDENCE_FORMAT_MISMATCH');
    expect(code({ kind: K.Invoice, format: 'VIDEO' })).toBe('DISPUTE_EVIDENCE_FORMAT_MISMATCH');
  });

  it('plafonne la taille selon le format', () => {
    expect(code({ bytes: 15_000_001 })).toBe('DISPUTE_EVIDENCE_TOO_LARGE');
    expect(code({ kind: K.Video, format: 'VIDEO', bytes: 60_000_001 })).toBe(
      'DISPUTE_EVIDENCE_TOO_LARGE',
    );
    expect(code({ kind: K.ExpertReport, format: 'PDF', bytes: 10_000_001 })).toBe(
      'DISPUTE_EVIDENCE_TOO_LARGE',
    );
  });

  it('plafonne le nombre de pièces et refuse un doublon', () => {
    expect(code({ count: 50 })).toBe('DISPUTE_EVIDENCE_LIMIT');
    expect(code({ duplicate: true })).toBe('DISPUTE_EVIDENCE_DUPLICATE');
  });

  it('les pièces se déposent pendant l’instruction ou un recours, plus après la décision', () => {
    for (const status of [
      S.Open,
      S.ToQualify,
      S.Investigating,
      S.AwaitingInfo,
      S.Mediation,
      S.Appealed,
    ]) {
      expect(code({ status })).toBeNull();
    }
    for (const status of [
      S.Recommended,
      S.DecisionValidated,
      S.Rejected,
      S.PaymentInProgress,
      S.Closed,
      S.Suspended,
    ]) {
      expect(code({ status })).toBe('DISPUTE_CLOSED_FOR_EVIDENCE');
    }
  });
});

describe('validation et suppression (MFC-11B §6 « les pièces validées deviennent immuables »)', () => {
  it('seule une pièce en attente se valide ou se rejette', () => {
    expect(ruleCode(() => assertReviewable(E.Pending))).toBeNull();
    for (const status of [E.Validated, E.Rejected, E.Archived, E.Deleted]) {
      expect(ruleCode(() => assertReviewable(status))).toBe('DISPUTE_EVIDENCE_NOT_PENDING');
    }
  });

  it('l’auteur retire sa pièce tant qu’elle n’est pas validée', () => {
    const own = { uploadedById: 'u1', actorId: 'u1', staff: false };
    expect(ruleCode(() => assertRemovable({ status: E.Pending, ...own }))).toBeNull();
    expect(ruleCode(() => assertRemovable({ status: E.Rejected, ...own }))).toBeNull();
    expect(ruleCode(() => assertRemovable({ status: E.Validated, ...own }))).toBe(
      'DISPUTE_EVIDENCE_IMMUTABLE',
    );
    expect(ruleCode(() => assertRemovable({ status: E.Archived, ...own }))).toBe(
      'DISPUTE_EVIDENCE_IMMUTABLE',
    );
    expect(ruleCode(() => assertRemovable({ status: E.Deleted, ...own }))).toBe(
      'DISPUTE_EVIDENCE_DELETED',
    );
  });

  it('personne d’autre que l’auteur ne la retire, sauf l’équipe', () => {
    expect(
      ruleCode(() =>
        assertRemovable({ status: E.Pending, uploadedById: 'u1', actorId: 'u2', staff: false }),
      ),
    ).toBe('DISPUTE_EVIDENCE_NOT_OWNER');
    expect(
      ruleCode(() =>
        assertRemovable({ status: E.Pending, uploadedById: 'u1', actorId: 's1', staff: true }),
      ),
    ).toBeNull();
  });
});
