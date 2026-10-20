import { ContractRuleError } from './contract-rule-error';

/** Code de la règle violée par `action`, null si elle passe. */
export function ruleCode(action: () => unknown): string | null {
  try {
    action();
  } catch (error) {
    if (error instanceof ContractRuleError) return error.code;
    throw error;
  }
  return null;
}
