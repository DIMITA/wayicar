/** Violation d'une règle d'état des lieux ; traduite en erreur HTTP par inspections.errors.ts. */
export class InspectionRuleError extends Error {
  constructor(
    readonly code: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}
