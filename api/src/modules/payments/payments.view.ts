import { transactionState } from './domain/transaction-state';
import { PaymentRefund } from './entities/payment-refund.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { Payout } from './entities/payout.entity';
import { Receipt } from './entities/receipt.entity';
import { RefundPart } from './entities/refund-part.entity';

/** Encaissement : numéro masqué seulement, jamais de donnée de moyen de paiement (RG-PAY-06). */
export const toChargeView = (charge: PaymentTransaction) => ({
  id: charge.id,
  paymentId: charge.bookingPaymentId,
  bookingId: charge.bookingId,
  purpose: charge.purpose,
  status: charge.status,
  state: transactionState('CHARGE', charge.status),
  amount: charge.amount,
  refundedAmount: charge.refundedAmount,
  currency: charge.currency,
  lines: charge.lines,
  method: charge.method,
  operator: charge.operator,
  phoneMasked: charge.payerPhoneMasked,
  providerReference: charge.providerReference,
  checkoutUrl: charge.checkoutUrl,
  expiresAt: charge.expiresAt,
  failureReason: charge.failureReason,
  createdAt: charge.createdAt,
  succeededAt: charge.succeededAt,
  closedAt: charge.closedAt,
});

export const toRefundView = (refund: PaymentRefund, parts: RefundPart[] = []) => ({
  id: refund.id,
  paymentId: refund.bookingPaymentId,
  bookingId: refund.bookingId,
  kind: refund.kind,
  status: refund.status,
  state: transactionState(refund.kind, refund.status),
  amount: refund.amount,
  currency: refund.currency,
  lines: refund.lines,
  depositAmount: refund.depositAmount,
  retainedAmount: refund.retainedAmount,
  reason: refund.reason,
  failureReason: refund.failureReason,
  parts: parts.map((part) => ({
    id: part.id,
    chargeId: part.transactionId,
    amount: part.amount,
    status: part.status,
    providerReference: part.providerReference,
  })),
  createdAt: refund.createdAt,
  completedAt: refund.completedAt,
});

export const toPayoutView = (payout: Payout) => ({
  id: payout.id,
  ownerId: payout.ownerId,
  status: payout.status,
  state: transactionState('PAYOUT', payout.status),
  amount: payout.amount,
  currency: payout.currency,
  items: payout.items,
  blockers: payout.blockers,
  operator: payout.operator,
  phoneMasked: payout.recipientPhoneMasked,
  providerReference: payout.providerReference,
  failureReason: payout.failureReason,
  createdAt: payout.createdAt,
  submittedAt: payout.submittedAt,
  completedAt: payout.completedAt,
});

export const toReceiptView = (receipt: Receipt) => ({
  id: receipt.id,
  number: receipt.number,
  type: receipt.type,
  bookingId: receipt.bookingId,
  amount: receipt.amount,
  currency: receipt.currency,
  details: receipt.details,
  issuer: 'Wayicar',
  issuedAt: receipt.issuedAt,
});
