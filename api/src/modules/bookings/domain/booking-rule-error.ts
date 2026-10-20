/** Violation d'une règle métier de réservation ; traduite en erreur HTTP par bookings.errors.ts. */
export class BookingRuleError extends Error {
  constructor(
    readonly code: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}
