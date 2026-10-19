/** Violation d'une règle métier véhicule ; traduite en erreur HTTP par vehicles.errors.ts. */
export class VehicleRuleError extends Error {
  constructor(
    readonly code: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}
