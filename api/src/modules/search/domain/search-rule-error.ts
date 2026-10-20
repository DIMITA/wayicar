/** Violation d'une règle de recherche ; traduite en erreur HTTP par search.errors.ts. */
export class SearchRuleError extends Error {
  constructor(
    readonly code: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}
