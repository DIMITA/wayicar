import { BookingRuleError } from './booking-rule-error';

/** Code de la règle violée par `action`, null si elle passe. */
export function ruleCode(action: () => unknown): string | null {
  try {
    action();
  } catch (error) {
    if (error instanceof BookingRuleError) return error.code;
    throw error;
  }
  return null;
}
