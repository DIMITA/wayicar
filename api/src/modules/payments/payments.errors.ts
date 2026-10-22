import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../../common/errors/domain-error';
import { formatXof } from '../../common/money/xof';
import { PaymentRuleError } from './domain/payment-rule-error';

const RULES: Record<
  string,
  { status: HttpStatus; message: (d: Record<string, unknown>) => string }
> = {
  PAYMENT_OPERATOR_UNSUPPORTED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      `Choisissez un opérateur Mobile Money proposé : ${(d.operators as string[]).join(', ')}.`,
  },
  PAYER_PHONE_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'Saisissez un numéro Mobile Money valide, au format international (+229…).',
  },
  REFUND_EXCEEDS_COLLECTED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      `Le remboursement dépasse le montant encaissé encore remboursable (${formatXof(Number(d.available))}).`,
  },
  REFUND_AMOUNT_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'Indiquez un montant de remboursement positif, en francs CFA entiers.',
  },
  PAYOUT_TRANSITION_FORBIDDEN: {
    status: HttpStatus.CONFLICT,
    message: () => "Ce versement n'est plus modifiable dans son état actuel.",
  },
};

export function toPaymentError(error: PaymentRuleError): DomainError {
  const rule = RULES[error.code];
  if (!rule)
    return new DomainError(
      error.code,
      'Opération de paiement impossible.',
      HttpStatus.CONFLICT,
      error.details,
    );
  return new DomainError(error.code, rule.message(error.details), rule.status, error.details);
}

export function applyPaymentRule<T>(rule: () => T): T {
  try {
    return rule();
  } catch (error) {
    if (error instanceof PaymentRuleError) throw toPaymentError(error);
    throw error;
  }
}

export const paymentSessionExpired = () =>
  new DomainError(
    'PAYMENT_SESSION_EXPIRED',
    'Le délai de paiement est dépassé : la réservation ne peut plus être payée.',
    HttpStatus.CONFLICT,
  );

export const paymentDeclined = () =>
  new DomainError(
    'PAYMENT_DECLINED',
    "L'opérateur a refusé le paiement. Vérifiez votre numéro et votre solde, puis réessayez.",
    HttpStatus.UNPROCESSABLE_ENTITY,
  );

export const transactionNotFound = () =>
  new DomainError('PAYMENT_NOT_FOUND', 'Paiement introuvable.', HttpStatus.NOT_FOUND);

export const refundNotFound = () =>
  new DomainError('REFUND_NOT_FOUND', 'Remboursement introuvable.', HttpStatus.NOT_FOUND);

export const payoutNotFound = () =>
  new DomainError('PAYOUT_NOT_FOUND', 'Versement introuvable.', HttpStatus.NOT_FOUND);

export const receiptNotFound = () =>
  new DomainError('RECEIPT_NOT_FOUND', 'Justificatif introuvable.', HttpStatus.NOT_FOUND);

export const payoutAccountNotFound = () =>
  new DomainError(
    'PAYOUT_ACCOUNT_NOT_FOUND',
    "Vous n'avez pas encore renseigné de coordonnées de versement.",
    HttpStatus.NOT_FOUND,
  );

export const payoutAccountCodeRequired = () =>
  new DomainError(
    'PAYOUT_ACCOUNT_CODE_REQUIRED',
    'Saisissez le code reçu par SMS pour modifier vos coordonnées de versement.',
    HttpStatus.UNPROCESSABLE_ENTITY,
  );

export const payoutAccountPhoneUnverified = () =>
  new DomainError(
    'PAYOUT_ACCOUNT_PHONE_UNVERIFIED',
    'Aucun numéro vérifié ne permet de vous envoyer le code de confirmation.',
    HttpStatus.CONFLICT,
  );

export const bookingNotVisible = () =>
  new DomainError('BOOKING_NOT_FOUND', 'Réservation introuvable.', HttpStatus.NOT_FOUND);

export const refundNotRetryable = () =>
  new DomainError(
    'REFUND_NOT_RETRYABLE',
    'Seul un remboursement en échec peut être relancé.',
    HttpStatus.CONFLICT,
  );

export const chargeNotCancellable = () =>
  new DomainError(
    'PAYMENT_NOT_CANCELLABLE',
    "Ce paiement n'est plus en attente : il ne peut pas être annulé.",
    HttpStatus.CONFLICT,
  );

export const payoutHoldExists = () =>
  new DomainError(
    'PAYOUT_HOLD_EXISTS',
    'Une retenue est déjà appliquée sur les revenus de cette réservation.',
    HttpStatus.CONFLICT,
  );

export const payoutHoldNotFound = () =>
  new DomainError(
    'PAYOUT_HOLD_NOT_FOUND',
    'Aucune retenue sur cette réservation.',
    HttpStatus.NOT_FOUND,
  );

export const simulationDisabled = () =>
  new DomainError('NOT_FOUND', 'Route introuvable.', HttpStatus.NOT_FOUND);

export const simulationNotReady = () =>
  new DomainError(
    'PAYMENT_NOT_SUBMITTED',
    "Cette opération n'a pas encore été transmise au prestataire.",
    HttpStatus.CONFLICT,
  );

export const unknownProvider = () =>
  new DomainError('NOT_FOUND', 'Route introuvable.', HttpStatus.NOT_FOUND);

export const rawBodyMissing = () =>
  new DomainError('WEBHOOK_BODY_MISSING', 'Corps de notification absent.', HttpStatus.BAD_REQUEST);
