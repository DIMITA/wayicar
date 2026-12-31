import { HttpStatus } from '@nestjs/common';
import { conflict, DomainError } from '../../common/errors/domain-error';
import { formatXof } from '../../common/money/xof';
import { CompanyChargeRefusal } from './domain/company-credit';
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
  BANK_ACCOUNT_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'Saisissez un IBAN valide. Il figure sur votre relevé d’identité bancaire.',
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
  WALLET_UNAVAILABLE: {
    status: HttpStatus.CONFLICT,
    message: () =>
      'Votre wallet ne permet pas cette opération pour le moment. Contactez le support.',
  },
  WALLET_BALANCE_INSUFFICIENT: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      `Le solde du wallet (${formatXof(Number(d.balance))}) ne suffit pas : il manque ${formatXof(Number(d.missing))}.`,
  },
  WALLET_AMOUNT_OUT_OF_RANGE: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      Number(d.max) === Number.MAX_SAFE_INTEGER
        ? `Indiquez un montant d’au moins ${formatXof(Number(d.min))}.`
        : `Indiquez un montant entre ${formatXof(Number(d.min))} et ${formatXof(Number(d.max))}.`,
  },
  WALLET_BALANCE_CAP_EXCEEDED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      `Le solde du wallet, rechargements en attente compris, ne peut pas dépasser ${formatXof(Number(d.maxBalance))}.`,
  },
  WALLET_WITHDRAWAL_CAP_EXCEEDED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: (d) =>
      `Plafond de retrait sur 24 heures atteint. Montant encore possible : ${formatXof(Number(d.remaining))}.`,
  },
  WALLET_ADJUSTMENT_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: () => 'Indiquez un montant non nul, en francs CFA entiers.',
  },
  WALLET_NOT_EMPTY: {
    status: HttpStatus.CONFLICT,
    message: (d) =>
      `Le wallet contient encore ${formatXof(Number(d.balance))} : videz-le avant de le fermer.`,
  },
  WALLET_TRANSITION_FORBIDDEN: {
    status: HttpStatus.CONFLICT,
    message: () => 'Ce changement de statut n’est pas possible.',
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

export const receiptNotCancellable = () =>
  new DomainError(
    'RECEIPT_NOT_CANCELLABLE',
    'Seule une facture qui n’est pas déjà couverte par un avoir peut être annulée.',
    HttpStatus.CONFLICT,
  );

export const receiptNotSent = () =>
  new DomainError(
    'RECEIPT_NOT_SENT',
    'L’e-mail n’est pas parti. Réessayez dans quelques minutes.',
    HttpStatus.BAD_GATEWAY,
  );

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

export const paymentReferenceMismatch = () =>
  new DomainError(
    'PAYMENT_REFERENCE_MISMATCH',
    'Cette transaction ne correspond pas à votre paiement.',
    HttpStatus.UNPROCESSABLE_ENTITY,
  );

export const manualTransferNotFound = () =>
  new DomainError('MANUAL_TRANSFER_NOT_FOUND', 'Virement introuvable.', HttpStatus.NOT_FOUND);

export const manualTransferStateInvalid = () =>
  new DomainError(
    'MANUAL_TRANSFER_STATE_INVALID',
    "Cette action n'est pas possible à l'étape actuelle du virement.",
    HttpStatus.CONFLICT,
  );

export const manualTransferReferenceUsed = () =>
  new DomainError(
    'MANUAL_TRANSFER_REFERENCE_USED',
    'Cette référence a déjà été déclarée pour un autre virement.',
    HttpStatus.CONFLICT,
  );

export const manualTransferSamePerson = () =>
  new DomainError(
    'SECOND_PERSON_REQUIRED',
    'Un autre membre de l’équipe doit confirmer ce virement.',
    HttpStatus.FORBIDDEN,
  );

export const refundRequestNotFound = () =>
  new DomainError(
    'REFUND_REQUEST_NOT_FOUND',
    'Demande de remboursement introuvable.',
    HttpStatus.NOT_FOUND,
  );

export const refundRequestClosed = () =>
  new DomainError(
    'REFUND_REQUEST_CLOSED',
    'Cette demande de remboursement a déjà été traitée.',
    HttpStatus.CONFLICT,
  );

export const refundRequestSamePerson = () =>
  new DomainError(
    'SECOND_PERSON_REQUIRED',
    'Un autre membre de l’équipe doit valider ce remboursement.',
    HttpStatus.FORBIDDEN,
  );

export const topUpNotFound = () =>
  new DomainError('WALLET_TOP_UP_NOT_FOUND', 'Rechargement introuvable.', HttpStatus.NOT_FOUND);

export const withdrawalNotFound = () =>
  new DomainError('WALLET_WITHDRAWAL_NOT_FOUND', 'Retrait introuvable.', HttpStatus.NOT_FOUND);

export const walletPhoneUnverified = () =>
  new DomainError(
    'WALLET_PHONE_UNVERIFIED',
    'Vérifiez le numéro de téléphone de votre compte pour retirer de l’argent.',
    HttpStatus.CONFLICT,
  );

export const walletUserNotFound = () =>
  new DomainError('USER_NOT_FOUND', 'Utilisateur introuvable.', HttpStatus.NOT_FOUND);

export const adjustmentNotFound = () =>
  new DomainError('WALLET_ADJUSTMENT_NOT_FOUND', 'Ajustement introuvable.', HttpStatus.NOT_FOUND);

export const adjustmentClosed = () =>
  new DomainError(
    'WALLET_ADJUSTMENT_CLOSED',
    'Cet ajustement a déjà été traité.',
    HttpStatus.CONFLICT,
  );

export const adjustmentSamePerson = () =>
  new DomainError(
    'SECOND_PERSON_REQUIRED',
    'Un autre administrateur doit valider cet ajustement.',
    HttpStatus.FORBIDDEN,
  );

const COMPANY_REFUSALS: Record<CompanyChargeRefusal, string> = {
  COMPANY_BILLING_OFF:
    'Votre entreprise ne peut pas être facturée pour cette location. Payez-la autrement.',
  COMPANY_INVOICE_OVERDUE:
    'Une facture de votre entreprise est en retard. Prévenez son gestionnaire ou payez autrement.',
  COMPANY_CREDIT_LIMIT:
    'Cette location dépasse le montant que votre entreprise peut encore engager.',
};

export const companyBillingRefused = (reason: CompanyChargeRefusal) =>
  new DomainError(reason, COMPANY_REFUSALS[reason], HttpStatus.UNPROCESSABLE_ENTITY);

export const companyInvoiceNotFound = () =>
  new DomainError('COMPANY_INVOICE_NOT_FOUND', 'Facture introuvable.', HttpStatus.NOT_FOUND);

export const companyInvoicePaid = () =>
  conflict('COMPANY_INVOICE_PAID', 'Cette facture est déjà réglée.');
