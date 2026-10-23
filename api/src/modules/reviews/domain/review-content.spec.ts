import {
  assertDraft,
  assertResponseText,
  assertSubmittable,
  ContentLimits,
  CRITERIA_BY_ROLE,
  forbiddenContent,
  ReviewCriterion as C,
  ReviewInput,
} from './review-content';
import { ReviewerRole } from './review-eligibility';
import { ruleCode } from './rule-code.spec-helper';

const limits: ContentLimits = {
  commentMinLength: 10,
  commentMaxLength: 1000,
  blockedTerms: ['connard', 'escroc de merde'],
};
const valid: ReviewInput & { criteria: Record<string, number>; comment: string } = {
  rating: 5,
  criteria: { [C.Communication]: 5, [C.VehicleCondition]: 4 },
  comment: 'Véhicule propre, propriétaire ponctuel et arrangeant.',
};
const code = (input: ReviewInput, role = ReviewerRole.Renter) =>
  ruleCode(() => assertSubmittable(role, input, limits));

describe('critères par rôle (MFC-10A §4, MFC-10B §4)', () => {
  it('le locataire note aussi le véhicule, le propriétaire le respect des conditions', () => {
    expect(CRITERIA_BY_ROLE[ReviewerRole.Renter]).toEqual([
      C.Punctuality,
      C.Communication,
      C.Cleanliness,
      C.VehicleCondition,
      C.ListingAccuracy,
    ]);
    expect(CRITERIA_BY_ROLE[ReviewerRole.Owner]).toEqual([
      C.Punctuality,
      C.Communication,
      C.ConditionsRespect,
      C.Cleanliness,
    ]);
  });
});

describe('avis soumis (MFC-10A §8)', () => {
  it('accepte une note, des critères facultatifs et un commentaire nettoyé', () => {
    expect(
      assertSubmittable(ReviewerRole.Renter, { ...valid, comment: `  ${valid.comment}  ` }, limits),
    ).toEqual(valid);
    expect(
      assertSubmittable(ReviewerRole.Renter, { ...valid, criteria: undefined }, limits).criteria,
    ).toEqual({});
  });

  it.each([0, 6, 4.5, Number.NaN, undefined])('refuse la note %s', (rating) => {
    expect(code({ ...valid, rating })).toBe(
      rating === undefined ? 'REVIEW_RATING_REQUIRED' : 'REVIEW_RATING_INVALID',
    );
  });

  it('refuse un critère hors bornes ou étranger au rôle', () => {
    expect(code({ ...valid, criteria: { [C.Communication]: 7 } })).toBe('REVIEW_CRITERION_INVALID');
    expect(code({ ...valid, criteria: { [C.ConditionsRespect]: 4 } })).toBe(
      'REVIEW_CRITERION_UNKNOWN',
    );
    expect(code({ ...valid, criteria: { [C.ListingAccuracy]: 4 } }, ReviewerRole.Owner)).toBe(
      'REVIEW_CRITERION_UNKNOWN',
    );
  });

  it('exige un commentaire ni vide ni trop court ni trop long', () => {
    expect(code({ ...valid, comment: '   ' })).toBe('REVIEW_COMMENT_REQUIRED');
    expect(code({ ...valid, comment: 'Bien.' })).toBe('REVIEW_COMMENT_TOO_SHORT');
    expect(code({ ...valid, comment: 'a'.repeat(1001) })).toBe('REVIEW_COMMENT_TOO_LONG');
    expect(code({ ...valid, comment: 'a'.repeat(1000) })).toBeNull();
  });

  it('filtre les contenus interdits avant publication', () => {
    expect(code({ ...valid, comment: 'Quel CONNARD, il est arrivé en retard.' })).toBe(
      'REVIEW_CONTENT_FORBIDDEN',
    );
  });
});

describe('brouillon', () => {
  it('accepte un avis incomplet mais pas des valeurs hors bornes', () => {
    expect(assertDraft(ReviewerRole.Renter, { rating: 4 }, limits)).toEqual({
      rating: 4,
      criteria: {},
      comment: null,
    });
    expect(ruleCode(() => assertDraft(ReviewerRole.Renter, { rating: 9 }, limits))).toBe(
      'REVIEW_RATING_INVALID',
    );
    expect(
      ruleCode(() => assertDraft(ReviewerRole.Renter, { comment: 'a'.repeat(1001) }, limits)),
    ).toBe('REVIEW_COMMENT_TOO_LONG');
  });
});

describe('filtrage automatique (MFC-10C §6)', () => {
  it.each([
    ['injure, accents et casse ignorés', 'Un vrai Connârd !', 'OFFENSIVE'],
    ['expression de plusieurs mots', 'c’est un ESCROC  DE  MERDE', 'OFFENSIVE'],
    ['numéro de téléphone', 'Appelez-le au +229 97 12 34 56 pour négocier', 'PERSONAL_DATA'],
    ['numéro collé', 'Son numéro : 0197123456', 'PERSONAL_DATA'],
    ['adresse e-mail', 'Écrivez à koffi.a@gmail.com', 'PERSONAL_DATA'],
    ['lien', 'Moins cher sur www.autre-site.com', 'LINK'],
    ['lien https', 'Voir https://exemple.bj/promo', 'LINK'],
  ])('%s', (_, text, reason) => {
    expect(forbiddenContent(text, limits.blockedTerms)).toContain(reason);
  });

  it('laisse passer une critique légitime, les montants et les kilométrages (RG-REV-05)', () => {
    expect(
      forbiddenContent(
        'Voiture sale, 35 000 FCFA pour 250 km et une heure de retard. Décevant.',
        limits.blockedTerms,
      ),
    ).toEqual([]);
    expect(forbiddenContent('Le classico était génial', ['connard'])).toEqual([]);
  });
});

describe('réponse à un avis (MFC-10C)', () => {
  it('exige un texte court et conforme', () => {
    expect(assertResponseText('  Merci pour votre retour !  ', 1000, limits.blockedTerms)).toBe(
      'Merci pour votre retour !',
    );
    expect(ruleCode(() => assertResponseText(' ', 1000, []))).toBe('REVIEW_RESPONSE_REQUIRED');
    expect(ruleCode(() => assertResponseText('a'.repeat(1001), 1000, []))).toBe(
      'REVIEW_RESPONSE_TOO_LONG',
    );
    expect(ruleCode(() => assertResponseText('Appelez le 97123456', 1000, []))).toBe(
      'REVIEW_CONTENT_FORBIDDEN',
    );
  });
});
