import { DELIVERY_LINE } from './vehicle-delivery';
import { OptionUnit, VehicleOption } from './vehicle-features';
import { VehicleRuleError } from './vehicle-rule-error';

/** Montants en XOF entiers. */
export interface PricingTerms {
  dailyPrice: number | null;
  /** null : la demi-journée n'est pas proposée, une journée est facturée. */
  halfDayPrice: number | null;
  weeklyDiscountPercent: number;
  monthlyDiscountPercent: number;
  minRentalDays: number;
  maxRentalDays: number | null;
  includedKmPerDay: number | null;
  /** Prix du samedi et du dimanche ; un tarif saisonnier l'emporte. */
  weekendPrice?: number | null;
  automaticDiscounts?: AutomaticDiscounts | null;
}

/** Remise accordée selon le délai entre la réservation et le départ (MFC-12E). */
export interface LeadDiscount {
  days: number;
  percent: number;
}

export interface AutomaticDiscounts {
  /** Départ dans `days` jours ou moins. */
  lastMinute: LeadDiscount | null;
  /** Départ dans `days` jours au moins. */
  earlyBird: LeadDiscount | null;
}

const MAX_LEAD_DAYS = 365;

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
const HOUR_MS = 3_600_000;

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
  if (terms.halfDayPrice !== null && terms.halfDayPrice > (terms.dailyPrice ?? 0)) {
    throw new VehicleRuleError('HALF_DAY_PRICE_INVALID');
  }
  assertDiscount(terms.weeklyDiscountPercent, policy);
  assertDiscount(terms.monthlyDiscountPercent, policy);
  if (terms.weekendPrice) assertDailyPrice(terms.weekendPrice, policy);
  if (terms.automaticDiscounts) validateAutomaticDiscounts(terms.automaticDiscounts, policy);
}

function validateAutomaticDiscounts(discounts: AutomaticDiscounts, policy: PricingPolicy): void {
  const { lastMinute, earlyBird } = discounts;
  for (const discount of [lastMinute, earlyBird]) {
    if (!discount) continue;
    assertDiscount(discount.percent, policy, 1);
    if (discount.days < 1 || discount.days > MAX_LEAD_DAYS) {
      throw new VehicleRuleError('LEAD_DISCOUNT_INVALID');
    }
  }
  if (lastMinute && earlyBird && lastMinute.days >= earlyBird.days) {
    throw new VehicleRuleError('LEAD_DISCOUNT_INVALID');
  }
}

export function validatePromoCode(
  code: { discountPercent: number; startDate: string; endDate: string },
  policy: PricingPolicy,
  today: string,
): void {
  assertDiscount(code.discountPercent, policy, 1);
  if (code.startDate > code.endDate || code.endDate < today) {
    throw new VehicleRuleError('PRICE_RULE_DATES_INVALID');
  }
}

export const isWeekend = (date: string) =>
  [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());

/** Jours entiers entre la réservation et le départ. */
export const leadDaysBetween = (bookedAt: Date, startAt: Date) =>
  Math.floor((startAt.getTime() - bookedAt.getTime()) / DAY_MS);

function leadPercent(discounts: AutomaticDiscounts | null | undefined, leadDays?: number): number {
  if (!discounts || leadDays === undefined) return 0;
  const { lastMinute, earlyBird } = discounts;
  if (lastMinute && leadDays < lastMinute.days) return lastMinute.percent;
  return earlyBird && leadDays >= earlyBird.days ? earlyBird.percent : 0;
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

export const isHalfDay = (startAt: Date, endAt: Date, maxHours: number) =>
  endAt.getTime() - startAt.getTime() <= maxHours * HOUR_MS;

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
  /** Durée d'une demi-journée au plus : tarif réduit si le propriétaire en propose un. */
  halfDay?: boolean;
  /** Frais de livraison (WF-35) ; absents : remise au lieu du véhicule. */
  deliveryFee?: number;
  /** Délai avant le départ, au moment de la réservation. */
  leadDays?: number;
  promoCode?: PromoCodeTerms | null;
}

export interface PromoCodeTerms {
  code: string;
  percent: number;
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
  halfDay: boolean;
  days: number;
  dayLines: QuoteDayLine[];
  baseAmount: number;
  promotionDiscount: number;
  longDurationDiscountPercent: number;
  longDurationDiscount: number;
  options: QuoteOptionLine[];
  optionsAmount: number;
  totalAmount: number;
  /** Code promo qui a réellement baissé le prix. */
  promoCode: PromoCodeTerms | null;
  /** null : kilométrage illimité. */
  includedKm: number | null;
}

const percentOf = (amount: number, percent: number) => Math.round((amount * percent) / 100);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/**
 * Ordre de calcul : prix du jour (saisonnier, sinon week-end, sinon base), meilleure remise du jour
 * (promotion, délai de réservation ou code promo : elles ne se cumulent pas),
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
  const halfDayRatio =
    input.halfDay && terms.halfDayPrice !== null ? terms.halfDayPrice / terms.dailyPrice : 1;
  const halfDay = halfDayRatio !== 1;
  const live = input.rules.filter((rule) => !rule.suspendedAt);
  const covering = (kind: PriceRuleKind, date: string) =>
    live.find((rule) => rule.kind === kind && rule.startDate <= date && date <= rule.endDate);
  const baseOf = (date: string) =>
    (isWeekend(date) ? terms.weekendPrice : null) ?? terms.dailyPrice!;
  const automaticPercent = leadPercent(terms.automaticDiscounts, input.leadDays);
  const ownPercents = dates.map((date) =>
    Math.max(covering(PriceRuleKind.Promotion, date)?.discountPercent ?? 0, automaticPercent),
  );
  const promoCode =
    input.promoCode && ownPercents.some((percent) => percent < input.promoCode!.percent)
      ? input.promoCode
      : null;
  const dayLines = dates.map((date, index) => ({
    date,
    price: Math.round(
      (covering(PriceRuleKind.Seasonal, date)?.dailyPrice ?? baseOf(date)) * halfDayRatio,
    ),
    promotionPercent: Math.max(ownPercents[index], promoCode?.percent ?? 0),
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
  const options = [...optionLines(input, days), ...deliveryLines(input.deliveryFee)];
  const optionsAmount = sum(options.map((line) => line.amount));
  return {
    currency: 'XOF',
    halfDay,
    days,
    dayLines,
    baseAmount,
    promotionDiscount,
    longDurationDiscountPercent,
    longDurationDiscount,
    options,
    optionsAmount,
    totalAmount: baseAmount - promotionDiscount - longDurationDiscount + optionsAmount,
    promoCode,
    includedKm:
      terms.includedKmPerDay === null
        ? null
        : Math.ceil(terms.includedKmPerDay * (halfDay ? 0.5 : days)),
  };
}

function deliveryLines(fee: number | undefined): QuoteOptionLine[] {
  if (fee === undefined) return [];
  const unit = OptionUnit.PerRental;
  return [{ code: DELIVERY_LINE, unit, unitPrice: fee, quantity: 1, amount: fee }];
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
