import { PriceRule, PriceRuleKind, PricingPolicy } from '../../vehicles/domain/vehicle-pricing';
import { periodPrice, promotionActive } from './search-pricing';

const policy: PricingPolicy = {
  minDailyPrice: 5_000,
  maxDailyPrice: 500_000,
  maxDiscountPercent: 50,
  weeklyMinDays: 7,
  monthlyMinDays: 30,
};
const terms = {
  dailyPrice: 30_000,
  halfDayPrice: null,
  weeklyDiscountPercent: 10,
  monthlyDiscountPercent: 0,
  minRentalDays: 2,
  maxRentalDays: null,
  includedKmPerDay: 200,
};
const promotion: PriceRule = {
  id: 'p',
  kind: PriceRuleKind.Promotion,
  startDate: '2026-11-02',
  endDate: '2026-11-03',
  dailyPrice: null,
  discountPercent: 20,
  suspendedAt: null,
};
const dates = (first: number, count: number) =>
  Array.from({ length: count }, (_, i) => `2026-11-${String(first + i).padStart(2, '0')}`);

describe('periodPrice (prix synchronisé avec le moteur de MFC-03E)', () => {
  it('reprend le total du devis, promotions et réductions comprises', () => {
    expect(periodPrice({ terms, rules: [promotion], dates: dates(2, 3), policy })).toEqual({
      days: 3,
      totalAmount: 90_000 - 12_000,
      includedKm: 600,
    });
  });

  it('applique la réduction longue durée', () => {
    expect(periodPrice({ terms, rules: [], dates: dates(10, 7), policy })?.totalAmount).toBe(
      189_000,
    );
  });

  it('null si la durée n’est pas louable ou si le prix manque', () => {
    expect(periodPrice({ terms, rules: [], dates: dates(2, 1), policy })).toBeNull();
    expect(
      periodPrice({ terms: { ...terms, dailyPrice: null }, rules: [], dates: dates(2, 3), policy }),
    ).toBeNull();
  });
});

describe('promotionActive', () => {
  it('vrai si une promotion non suspendue couvre l’un des jours', () => {
    expect(promotionActive([promotion], dates(1, 2))).toBe(true);
    expect(promotionActive([promotion], dates(5, 2))).toBe(false);
    expect(promotionActive([{ ...promotion, suspendedAt: new Date() }], dates(2, 1))).toBe(false);
  });
});
