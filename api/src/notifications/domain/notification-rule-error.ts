/** Violation d'une règle de notification ; traduite en erreur HTTP par notifications.errors.ts. */
export class NotificationRuleError extends Error {
  constructor(
    readonly code: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}
