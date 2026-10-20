import { OptionUnit, VehicleOption } from './vehicle-features';
import { VehicleRuleError } from './vehicle-rule-error';

/** Montants en XOF entiers. Livraison et demi-journée (phase 2) hors périmètre. */
export interface PricingTerms {
  dailyPrice: number | null;
  weeklyDiscountPercent: number;
  monthlyDiscountPercent: number;
  minRentalDays: number;
  maxRentalDays: number | null;
  includedKmPerDay: number | null;
}

export interface PricingPolicy {
  minDailyPrice: number;
  maxDailyPrice: number;
  maxDiscountPercent: number;
  weeklyMinDays: number;
  monthlyMinDays: number;
}

export enum PriceRuleKind {
  /** Prix journalier remplacé sur une période. */
  Seasonal = 'SEASONAL',
  /** Pourcentage de réduction sur une période. */
  Promotion = 'PROMOTION',
}

export type PriceRuleStatus = 'PLANNED' | 'ACTIVE' | 'EXPIRED' | 'SUSPENDED';

export interface PriceRule {
  id: string;
  kind: PriceRuleKind;
  /** Dates locales incluses, AAAA-MM-JJ. */
  startDate: string;
  endDate: string;
  dailyPrice: number | null;
  discountPercent: number | null;
  suspendedAt: Date | null;
}

const DAY_MS = 86_400_000;

function assertDailyPrice(price: number, policy: PricingPolicy): void {
  if (price < policy.minDailyPrice || price > policy.maxDailyPrice) {
    throw new VehicleRuleError('PRICE_OUT_OF_RANGE', {
      min: policy.minDailyPrice,
      max: policy.maxDailyPrice,
    });
  }
}

function assertDiscount(percent: number, policy: PricingPolicy, minimum = 0): void {
  if (percent < minimum || percent > policy.maxDiscountPercent) {
    throw new VehicleRuleError('DISCOUNT_OUT_OF_RANGE', { max: policy.maxDiscountPercent });
  }
}

export function validateBasePricing(terms: PricingTerms, policy: PricingPolicy): void {
  if (terms.dailyPrice !== null) assertDailyPrice(terms.dailyPrice, policy);
  assertDiscount(terms.weeklyDiscountPercent, policy);
  assertDiscount(terms.monthlyDiscountPercent, policy);
}

export interface DepositBounds {
  minDepositAmount: number;
  maxDepositAmount: number;
}

/** Caution fixée par le propriétaire dans les bornes de la plateforme (D-001). */
export function validateDeposit(amount: number, bounds: DepositBounds): void {
  if (amount < bounds.minDepositAmount || amount > bounds.maxDepositAmount) {
    throw new VehicleRuleError('DEPOSIT_OUT_OF_RANGE', {
      min: bounds.minDepositAmount,
      max: bounds.maxDepositAmount,
    });
  }
}

export function priceRuleStatus(rule: PriceRule, today: string): PriceRuleStatus {
  if (rule.suspendedAt) return 'SUSPENDED';
  if (rule.endDate < today) return 'EXPIRED';
  return rule.startDate > today ? 'PLANNED' : 'ACTIVE';
}

export function validatePriceRule(rule: PriceRule, policy: PricingPolicy, today: string): void {
  if (rule.startDate > rule.endDate || rule.endDate < today) {
    throw new VehicleRuleError('PRICE_RULE_DATES_INVALID');
  }
  if (rule.kind === PriceRuleKind.Seasonal) assertDailyPrice(rule.dailyPrice ?? 0, policy);
  else assertDiscount(rule.discountPercent ?? 0, policy, 1);
}

const datesOverlap = (a: PriceRule, b: PriceRule) =>
  a.startDate <= b.endDate && b.startDate <= a.endDate;

/** Une seule règle de chaque nature par jour : une seule promotion principale (MFC-03E §6). */
export function assertNoRuleConflict(
  candidate: PriceRule,
  existing: PriceRule[],
  today: string,
): void {
  const conflict = existing.find(
    (rule) =>
      rule.id !== candidate.id &&
      rule.kind === candidate.kind &&
      ['PLANNED', 'ACTIVE'].includes(priceRuleStatus(rule, today)) &&
      datesOverlap(rule, candidate),
  );
  if (conflict) throw new VehicleRuleError('PRICE_RULE_CONFLICT', { ruleId: conflict.id });
}

/** Jours entamés par tranche de 24 h. */
export function rentalDays(startAt: Date, endAt: Date): number {
  return Math.max(1, Math.ceil((endAt.getTime() - startAt.getTime()) / DAY_MS));
}

export function localDate(instant: Date, timezone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(instant);
}

export function rentalDates(startAt: Date, days: number, timezone: string): string[] {
  return Array.from({ length: days }, (_, i) =>
    localDate(new Date(startAt.getTime() + i * DAY_MS), timezone),
  );
}

export interface QuoteInput {
  terms: PricingTerms;
  rules: PriceRule[];
  /** Date locale de chaque jour de location. */
  dates: string[];
  offeredOptions: VehicleOption[];
  selectedOptions: string[];
  policy: PricingPolicy;
}

export interface QuoteDayLine {
  date: string;
  price: number;
  promotionPercent: number;
}

export interface QuoteOptionLine {
  code: string;
  unit: OptionUnit;
  unitPrice: number;
  quantity: number;
  amount: number;
}

export interface Quote {
  currency: 'XOF';
  days: number;
  dayLines: QuoteDayLine[];
  baseAmount: number;
  promotionDiscount: number;
  longDurationDiscountPercent: number;
  longDurationDiscount: number;
  options: QuoteOptionLine[];
  optionsAmount: number;
  totalAmount: number;
  /** null : kilométrage illimité. */
  includedKm: number | null;
}

const percentOf = (amount: number, percent: number) => Math.round((amount * percent) / 100);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/**
 * Ordre de calcul : prix du jour (saisonnier sinon base), promotion sur les jours couverts,
 * puis réduction longue durée sur le montant obtenu (MFC-03E §6). Frais de service, caution et
 * taxes sont ajoutés par les modules Réservation et Paiement.
 */
export function quote(input: QuoteInput): Quote {
  const { terms, dates, policy } = input;
  if (terms.dailyPrice === null) throw new VehicleRuleError('PRICE_NOT_SET');
  const days = dates.length;
  if (days < terms.minRentalDays || (terms.maxRentalDays !== null && days > terms.maxRentalDays)) {
    throw new VehicleRuleError('RENTAL_DURATION_OUT_OF_RANGE', {
      min: terms.minRentalDays,
      max: terms.maxRentalDays,
    });
  }
  const live = input.rules.filter((rule) => !rule.suspendedAt);
  const covering = (kind: PriceRuleKind, date: string) =>
    live.find((rule) => rule.kind === kind && rule.startDate <= date && date <= rule.endDate);
  const dayLines = dates.map((date) => ({
    date,
    price: covering(PriceRuleKind.Seasonal, date)?.dailyPrice ?? terms.dailyPrice!,
    promotionPercent: covering(PriceRuleKind.Promotion, date)?.discountPercent ?? 0,
  }));
  const baseAmount = sum(dayLines.map((line) => line.price));
  const promotionDiscount = sum(
    dayLines.map((line) => percentOf(line.price, line.promotionPercent)),
  );
  const longDurationDiscountPercent = longDurationPercent(days, terms, policy);
  const longDurationDiscount = percentOf(
    baseAmount - promotionDiscount,
    longDurationDiscountPercent,
  );
  const options = optionLines(input, days);
  const optionsAmount = sum(options.map((line) => line.amount));
  return {
    currency: 'XOF',
    days,
    dayLines,
    baseAmount,
    promotionDiscount,
    longDurationDiscountPercent,
    longDurationDiscount,
    options,
    optionsAmount,
    totalAmount: baseAmount - promotionDiscount - longDurationDiscount + optionsAmount,
    includedKm: terms.includedKmPerDay === null ? null : terms.includedKmPerDay * days,
  };
}

function longDurationPercent(days: number, terms: PricingTerms, policy: PricingPolicy): number {
  if (days >= policy.monthlyMinDays && terms.monthlyDiscountPercent > 0) {
    return terms.monthlyDiscountPercent;
  }
  return days >= policy.weeklyMinDays ? terms.weeklyDiscountPercent : 0;
}

function optionLines(input: QuoteInput, days: number): QuoteOptionLine[] {
  return [...new Set(input.selectedOptions)].map((code) => {
    const option = input.offeredOptions.find((offered) => offered.code === code);
    if (!option) throw new VehicleRuleError('OPTION_NOT_OFFERED', { code });
    const quantity = option.unit === OptionUnit.PerDay ? days : 1;
    return {
      code,
      unit: option.unit,
      unitPrice: option.price,
      quantity,
      amount: option.price * quantity,
    };
  });
}
