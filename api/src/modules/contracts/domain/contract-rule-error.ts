/** Violation d'une règle contractuelle ; traduite en erreur HTTP par contracts.errors.ts. */
export class ContractRuleError extends Error {
  constructor(
    readonly code: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}
