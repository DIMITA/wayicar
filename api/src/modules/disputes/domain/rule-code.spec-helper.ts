import { DisputeRuleError } from './dispute-rule-error';

/** Code de la règle violée par `action`, null si elle passe. */
export function ruleCode(action: () => unknown): string | null {
  try {
    action();
  } catch (error) {
    if (error instanceof DisputeRuleError) return error.code;
    throw error;
  }
  return null;
}
