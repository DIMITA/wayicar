/** Violation d'une règle métier de paiement ; traduite en erreur HTTP par payments.errors.ts. */
export class PaymentRuleError extends Error {
  constructor(
    readonly code: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}
