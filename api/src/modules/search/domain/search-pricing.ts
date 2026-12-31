import { VehicleRuleError } from '../../vehicles/domain/vehicle-rule-error';
import {
  PriceRule,
  PriceRuleKind,
  PricingPolicy,
  PricingTerms,
  quote,
} from '../../vehicles/domain/vehicle-pricing';

export interface PeriodPrice {
  days: number;
  totalAmount: number;
  includedKm: number | null;
}

/**
 * Prix de la période demandée, calculé par le moteur de MFC-03E (sans option ni frais).
 * null : durée hors des bornes du véhicule ou prix non défini.
 */
export function periodPrice(input: {
  terms: PricingTerms;
  rules: PriceRule[];
  dates: string[];
  policy: PricingPolicy;
  halfDay?: boolean;
  leadDays?: number;
}): PeriodPrice | null {
  try {
    const result = quote({ ...input, offeredOptions: [], selectedOptions: [] });
    return { days: result.days, totalAmount: result.totalAmount, includedKm: result.includedKm };
  } catch (error) {
    if (error instanceof VehicleRuleError) return null;
    throw error;
  }
}

export function promotionActive(rules: PriceRule[], dates: string[]): boolean {
  return rules.some(
    (rule) =>
      rule.kind === PriceRuleKind.Promotion &&
      !rule.suspendedAt &&
      dates.some((date) => rule.startDate <= date && date <= rule.endDate),
  );
}
