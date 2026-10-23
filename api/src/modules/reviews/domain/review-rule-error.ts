/** Violation d'une règle d'avis ; traduite en erreur HTTP par reviews.errors.ts. */
export class ReviewRuleError extends Error {
  constructor(
    readonly code: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}
