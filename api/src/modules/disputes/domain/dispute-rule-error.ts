/** Violation d'une règle des litiges ; traduite en erreur HTTP par disputes.errors.ts. */
export class DisputeRuleError extends Error {
  constructor(
    readonly code: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}
