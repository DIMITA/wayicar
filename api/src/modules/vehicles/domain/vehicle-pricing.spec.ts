import { OptionUnit } from './vehicle-features';
import {
  assertNoRuleConflict,
  PriceRule,
  PriceRuleKind,
  priceRuleStatus,
  PricingTerms,
  quote,
  QuoteInput,
  rentalDates,
  rentalDays,
  validateBasePricing,
  validateDeposit,
  validatePriceRule,
} from './vehicle-pricing';
import { VehicleRuleError } from './vehicle-rule-error';

const ruleError = (action: () => unknown) => {
  try {
    action();
  } catch (error) {
    if (error instanceof VehicleRuleError) return { code: error.code, details: error.details };
    throw error;
  }
  return null;
};

const policy = {
  minDailyPrice: 5_000,
  maxDailyPrice: 500_000,
  maxDiscountPercent: 50,
  weeklyMinDays: 7,
  monthlyMinDays: 30,
};

const terms: PricingTerms = {
  dailyPrice: 35_000,
  weeklyDiscountPercent: 0,
  monthlyDiscountPercent: 0,
  minRentalDays: 1,
  maxRentalDays: null,
  includedKmPerDay: null,
};

const today = '2026-10-20';

const datesFrom = (first: string, count: number) =>
  Array.from({ length: count }, (_, i) =>
    new Date(Date.parse(first) + i * 86_400_000).toISOString().slice(0, 10),
  );

const input = (overrides: Partial<QuoteInput> = {}): QuoteInput => ({
  terms,
  rules: [],
  dates: datesFrom('2026-11-02', 3),
  offeredOptions: [],
  selectedOptions: [],
  policy,
  ...overrides,
});

const rule = (overrides: Partial<PriceRule>): PriceRule => ({
  id: 'r1',
  kind: PriceRuleKind.Seasonal,
  startDate: '2026-12-20',
  endDate: '2027-01-05',
  dailyPrice: 45_000,
  discountPercent: null,
  suspendedAt: null,
  ...overrides,
});

describe('validateBasePricing (MFC-03E §8)', () => {
  it('accepte un prix dans les bornes', () => {
    expect(ruleError(() => validateBasePricing(terms, policy))).toBeNull();
  });

  it('refuse un prix hors des bornes configurées', () => {
    expect(ruleError(() => validateBasePricing({ ...terms, dailyPrice: 1_000 }, policy))).toEqual({
      code: 'PRICE_OUT_OF_RANGE',
      details: { min: 5_000, max: 500_000 },
    });
  });

  it('refuse une réduction longue durée au-delà du plafond', () => {
    expect(
      ruleError(() => validateBasePricing({ ...terms, monthlyDiscountPercent: 60 }, policy))?.code,
    ).toBe('DISCOUNT_OUT_OF_RANGE');
  });
});

describe('durée et dates de location', () => {
  it('compte les jours entamés par tranche de 24 h, au moins un', () => {
    const start = new Date('2026-11-02T09:00:00Z');
    expect(rentalDays(start, new Date('2026-11-05T09:00:00Z'))).toBe(3);
    expect(rentalDays(start, new Date('2026-11-05T10:00:00Z'))).toBe(4);
    expect(rentalDays(start, new Date('2026-11-02T12:00:00Z'))).toBe(1);
  });

  it('donne la date locale de chaque jour de location', () => {
    expect(rentalDates(new Date('2026-11-02T23:30:00Z'), 2, 'Africa/Porto-Novo')).toEqual([
      '2026-11-03',
      '2026-11-04',
    ]);
  });
});

describe('règles tarifaires (MFC-03E §7)', () => {
  it('Planifiée, Active, Expirée ou Suspendue selon les dates', () => {
    expect(priceRuleStatus(rule({}), today)).toBe('PLANNED');
    expect(priceRuleStatus(rule({ startDate: '2026-10-01' }), today)).toBe('ACTIVE');
    expect(priceRuleStatus(rule({ startDate: '2026-01-01', endDate: '2026-02-01' }), today)).toBe(
      'EXPIRED',
    );
    expect(priceRuleStatus(rule({ suspendedAt: new Date() }), today)).toBe('SUSPENDED');
  });

  it('refuse des dates incohérentes ou déjà passées', () => {
    expect(
      ruleError(() =>
        validatePriceRule(rule({ startDate: '2027-01-05', endDate: '2026-12-20' }), policy, today),
      )?.code,
    ).toBe('PRICE_RULE_DATES_INVALID');
    expect(
      ruleError(() =>
        validatePriceRule(rule({ startDate: '2026-01-01', endDate: '2026-02-01' }), policy, today),
      )?.code,
    ).toBe('PRICE_RULE_DATES_INVALID');
  });

  it('borne le prix saisonnier et le pourcentage de promotion', () => {
    expect(
      ruleError(() => validatePriceRule(rule({ dailyPrice: 900_000 }), policy, today))?.code,
    ).toBe('PRICE_OUT_OF_RANGE');
    expect(
      ruleError(() =>
        validatePriceRule(
          rule({ kind: PriceRuleKind.Promotion, dailyPrice: null, discountPercent: 80 }),
          policy,
          today,
        ),
      )?.code,
    ).toBe('DISCOUNT_OUT_OF_RANGE');
  });

  it('détecte deux règles de même nature qui se chevauchent (une seule promotion principale)', () => {
    const existing = [
      rule({ id: 'old', kind: PriceRuleKind.Promotion, dailyPrice: null, discountPercent: 10 }),
    ];
    const candidate = rule({
      id: 'new',
      kind: PriceRuleKind.Promotion,
      dailyPrice: null,
      discountPercent: 15,
      startDate: '2027-01-01',
      endDate: '2027-01-10',
    });
    expect(ruleError(() => assertNoRuleConflict(candidate, existing, today))).toEqual({
      code: 'PRICE_RULE_CONFLICT',
      details: { ruleId: 'old' },
    });
  });

  it('autorise une saison et une promotion simultanées, ou une règle suspendue', () => {
    const season = rule({});
    const promo = rule({
      id: 'p',
      kind: PriceRuleKind.Promotion,
      dailyPrice: null,
      discountPercent: 10,
    });
    expect(ruleError(() => assertNoRuleConflict(promo, [season], today))).toBeNull();
    expect(
      ruleError(() =>
        assertNoRuleConflict(rule({ id: 'x' }), [rule({ suspendedAt: new Date() })], today),
      ),
    ).toBeNull();
  });
});

describe('quote (simulation tarifaire, MFC-03E §5-6)', () => {
  it('multiplie le prix journalier par le nombre de jours', () => {
    expect(quote(input())).toMatchObject({
      days: 3,
      currency: 'XOF',
      baseAmount: 105_000,
      promotionDiscount: 0,
      longDurationDiscount: 0,
      optionsAmount: 0,
      totalAmount: 105_000,
    });
  });

  it('applique la réduction hebdomadaire à partir de 7 jours', () => {
    const result = quote(
      input({ terms: { ...terms, weeklyDiscountPercent: 10 }, dates: datesFrom('2026-11-02', 7) }),
    );
    expect(result).toMatchObject({
      baseAmount: 245_000,
      longDurationDiscountPercent: 10,
      longDurationDiscount: 24_500,
      totalAmount: 220_500,
    });
  });

  it('préfère la réduction mensuelle à partir de 30 jours', () => {
    const result = quote(
      input({
        terms: { ...terms, weeklyDiscountPercent: 10, monthlyDiscountPercent: 20 },
        dates: datesFrom('2026-11-02', 30),
      }),
    );
    expect(result.longDurationDiscountPercent).toBe(20);
    expect(result.totalAmount).toBe(840_000);
  });

  it('remplace le prix de base par le tarif saisonnier les jours concernés', () => {
    const result = quote(
      input({ rules: [rule({})], dates: ['2026-12-19', '2026-12-20', '2026-12-21'] }),
    );
    expect(result.dayLines.map((line) => line.price)).toEqual([35_000, 45_000, 45_000]);
    expect(result.baseAmount).toBe(125_000);
  });

  it('applique la promotion aux seuls jours couverts, puis la réduction longue durée', () => {
    const promo = rule({
      kind: PriceRuleKind.Promotion,
      dailyPrice: null,
      discountPercent: 10,
      startDate: '2026-11-01',
      endDate: '2026-11-03',
    });
    const result = quote(
      input({
        rules: [promo],
        terms: { ...terms, weeklyDiscountPercent: 10 },
        dates: datesFrom('2026-11-02', 7),
      }),
    );
    expect(result.promotionDiscount).toBe(7_000);
    expect(result.longDurationDiscount).toBe(23_800);
    expect(result.totalAmount).toBe(214_200);
  });

  it('ignore une règle suspendue', () => {
    const result = quote(
      input({ rules: [rule({ suspendedAt: new Date() })], dates: ['2026-12-21'] }),
    );
    expect(result.totalAmount).toBe(35_000);
  });

  it('ajoute les options choisies, par jour ou par location', () => {
    const result = quote(
      input({
        offeredOptions: [
          { code: 'CHILD_SEAT', price: 2_000, unit: OptionUnit.PerDay },
          { code: 'PREMIUM_CLEANING', price: 5_000, unit: OptionUnit.PerRental },
          { code: 'GPS_UNIT', price: 1_000, unit: OptionUnit.PerDay },
        ],
        selectedOptions: ['CHILD_SEAT', 'PREMIUM_CLEANING'],
      }),
    );
    expect(result.options).toEqual([
      { code: 'CHILD_SEAT', unit: 'PER_DAY', unitPrice: 2_000, quantity: 3, amount: 6_000 },
      {
        code: 'PREMIUM_CLEANING',
        unit: 'PER_RENTAL',
        unitPrice: 5_000,
        quantity: 1,
        amount: 5_000,
      },
    ]);
    expect(result.totalAmount).toBe(116_000);
  });

  it('arrondit les réductions au franc près', () => {
    const result = quote(
      input({
        terms: { ...terms, dailyPrice: 33_333, weeklyDiscountPercent: 7 },
        dates: datesFrom('2026-11-02', 7),
      }),
    );
    expect(Number.isInteger(result.longDurationDiscount)).toBe(true);
    expect(result.totalAmount).toBe(233_331 - Math.round(233_331 * 0.07));
  });

  it('indique le kilométrage inclus', () => {
    expect(quote(input({ terms: { ...terms, includedKmPerDay: 200 } })).includedKm).toBe(600);
    expect(quote(input()).includedKm).toBeNull();
  });

  it('refuse une durée hors des limites du propriétaire', () => {
    expect(ruleError(() => quote(input({ terms: { ...terms, minRentalDays: 5 } })))).toEqual({
      code: 'RENTAL_DURATION_OUT_OF_RANGE',
      details: { min: 5, max: null },
    });
  });

  it('refuse une option non proposée', () => {
    expect(ruleError(() => quote(input({ selectedOptions: ['DRONE'] })))?.code).toBe(
      'OPTION_NOT_OFFERED',
    );
  });

  it('refuse un véhicule sans prix', () => {
    expect(ruleError(() => quote(input({ terms: { ...terms, dailyPrice: null } })))?.code).toBe(
      'PRICE_NOT_SET',
    );
  });
});

describe('validateDeposit (D-001 : caution fixée par véhicule)', () => {
  const bounds = { minDepositAmount: 0, maxDepositAmount: 1_000_000 };

  it('accepte une caution dans les bornes, ou aucune caution', () => {
    expect(() => validateDeposit(100_000, bounds)).not.toThrow();
    expect(() => validateDeposit(0, bounds)).not.toThrow();
  });

  it('refuse une caution hors des bornes', () => {
    expect(() => validateDeposit(1_000_001, bounds)).toThrow(
      new VehicleRuleError('DEPOSIT_OUT_OF_RANGE', { min: 0, max: 1_000_000 }),
    );
  });
});
