import {
  assertClaim,
  assertDescription,
  autoQualify,
  DisputeCategory as C,
  Priority as P,
  priorityOf,
  Severity as V,
  slaDueAt,
} from './dispute-qualification';
import { ruleCode } from './rule-code.spec-helper';

const settings = {
  categories: {
    [C.Damage]: { severity: V.Medium, autoQualify: true },
    [C.LateReturn]: { severity: V.Low, autoQualify: true },
    [C.Fraud]: { severity: V.Critical, autoQualify: false },
    [C.Other]: { severity: V.Low, autoQualify: false },
  },
  amountThresholds: { medium: 50_000, high: 200_000, critical: 1_000_000 },
};

describe('qualification automatique (MFC-11A §5, KPI « taux de qualification automatique »)', () => {
  it('reprend la gravité par défaut de la catégorie', () => {
    expect(
      autoQualify(
        { category: C.LateReturn, claimedAmount: null, depositAmount: 100_000 },
        settings,
      ),
    ).toEqual({
      severity: V.Low,
      priority: P.Low,
      autoQualified: true,
    });
  });

  it('un montant élevé relève la gravité', () => {
    const qualified = autoQualify(
      { category: C.LateReturn, claimedAmount: 250_000, depositAmount: 300_000 },
      settings,
    );
    expect(qualified).toMatchObject({ severity: V.High, priority: P.High });
    expect(
      autoQualify({ category: C.Damage, claimedAmount: 10_000, depositAmount: 100_000 }, settings)
        .severity,
    ).toBe(V.Medium);
  });

  it('un montant au-delà de la caution remonte la priorité d’un cran (D-055, reste à recouvrer)', () => {
    expect(
      autoQualify({ category: C.Damage, claimedAmount: 60_000, depositAmount: 50_000 }, settings),
    ).toMatchObject({
      severity: V.Medium,
      priority: P.High,
    });
  });

  it('fraude et « autre » attendent une analyse humaine', () => {
    expect(
      autoQualify({ category: C.Fraud, claimedAmount: null, depositAmount: 0 }, settings),
    ).toEqual({
      severity: V.Critical,
      priority: P.Urgent,
      autoQualified: false,
    });
    expect(
      autoQualify({ category: C.Other, claimedAmount: null, depositAmount: 0 }, settings)
        .autoQualified,
    ).toBe(false);
  });

  it('refuse une catégorie absente de la configuration', () => {
    expect(
      ruleCode(() =>
        autoQualify({ category: C.Behaviour, claimedAmount: null, depositAmount: 0 }, settings),
      ),
    ).toBe('DISPUTE_CATEGORY_UNKNOWN');
  });
});

describe('priorité et SLA (MFC-11A §6 « les SLA démarrent dès la qualification »)', () => {
  it('la priorité suit la gravité, sans dépasser « urgente »', () => {
    expect(priorityOf(V.Low, false)).toBe(P.Low);
    expect(priorityOf(V.Medium, false)).toBe(P.Normal);
    expect(priorityOf(V.High, false)).toBe(P.High);
    expect(priorityOf(V.Critical, false)).toBe(P.Urgent);
    expect(priorityOf(V.Critical, true)).toBe(P.Urgent);
  });

  it('l’échéance dépend de la priorité', () => {
    const from = new Date('2026-10-23T10:00:00Z');
    const hours = { [P.Urgent]: 24, [P.High]: 48, [P.Normal]: 72, [P.Low]: 120 };
    expect(slaDueAt(from, P.Normal, hours)).toEqual(new Date('2026-10-26T10:00:00Z'));
    expect(slaDueAt(from, P.Urgent, hours)).toEqual(new Date('2026-10-24T10:00:00Z'));
  });
});

describe('données obligatoires et dépassements (MFC-11A §8)', () => {
  const limits = { min: 10, max: 2000 };

  it('exige une description utile, sans dépasser la longueur maximale', () => {
    expect(ruleCode(() => assertDescription('  ', limits))).toBe('DISPUTE_DESCRIPTION_REQUIRED');
    expect(ruleCode(() => assertDescription('Rayure', limits))).toBe(
      'DISPUTE_DESCRIPTION_REQUIRED',
    );
    expect(ruleCode(() => assertDescription('a'.repeat(2001), limits))).toBe(
      'DISPUTE_DESCRIPTION_TOO_LONG',
    );
    expect(ruleCode(() => assertDescription('Rayure sur le pare-chocs', limits))).toBeNull();
  });

  it('un montant réclamé est un entier positif plafonné', () => {
    expect(ruleCode(() => assertClaim(null, 5_000_000))).toBeNull();
    expect(ruleCode(() => assertClaim(30_000, 5_000_000))).toBeNull();
    expect(ruleCode(() => assertClaim(-1, 5_000_000))).toBe('DISPUTE_AMOUNT_INVALID');
    expect(ruleCode(() => assertClaim(10.5, 5_000_000))).toBe('DISPUTE_AMOUNT_INVALID');
    expect(ruleCode(() => assertClaim(5_000_001, 5_000_000))).toBe('DISPUTE_AMOUNT_TOO_HIGH');
  });
});
