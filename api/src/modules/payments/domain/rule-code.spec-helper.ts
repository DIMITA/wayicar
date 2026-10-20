import { PaymentRuleError } from './payment-rule-error';

/** Code de la règle violée par `action`, null si elle passe. */
export function ruleCode(action: () => unknown): string | null {
  try {
    action();
  } catch (error) {
    if (error instanceof PaymentRuleError) return error.code;
    throw error;
  }
  return null;
}
