import type { PaymentLine } from '../domain/booking-price';

/** Moyen de paiement choisi par le locataire (WF-13 : Mobile Money, numéro saisi ou confirmé). */
export interface PayerInput {
  operator: string;
  /** Absent : numéro du compte. */
  phone?: string | null;
}

/** Payeur validé par MFC-06 : opérateur proposé, numéro E.164. */
export interface PayerDetails {
  operator: string;
  phone: string;
}

export interface PaymentRequest {
  /** Identifiant de l'intention côté réservation (booking_payments.id), clé d'idempotence. */
  paymentId: string;
  bookingId: string;
  bookingReference: string;
  payerId: string;
  currency: 'XOF';
  amount: number;
  /** Location, options, frais et caution sur des lignes séparées (MFC-06A §4). */
  lines: PaymentLine[];
  purpose: 'BOOKING' | 'CHANGE';
  payer: PayerDetails;
  /** Au-delà, la réservation ou la modification expire : MFC-06 ne doit plus encaisser. */
  expiresAt: Date;
}

export interface PaymentInitiation {
  providerReference: string | null;
}

export interface RefundRequest {
  refundId: string;
  bookingId: string;
  bookingReference: string;
  payeeId: string;
  currency: 'XOF';
  amount: number;
  lines: PaymentLine[];
  reason: string;
}

export interface DepositSettlementRequest {
  settlementId: string;
  bookingId: string;
  bookingReference: string;
  renterId: string;
  ownerId: string;
  currency: 'XOF';
  depositAmount: number;
  /** 0 : restitution intégrale. */
  retainedAmount: number;
  reason: string;
}

/**
 * Port vers le module Paiement (MFC-06). La réservation décide des montants ; MFC-06 exécute
 * auprès du prestataire (D-007), vérifie chaque transaction puis rappelle BookingPaymentEvents.
 * Aucune méthode ne confirme un paiement : seule la vérification serveur de MFC-06 le fait
 * (RG-PAY-01).
 */
export abstract class BookingPayments {
  /** Valide le moyen de paiement avant d'enregistrer la demande (opérateur, numéro). */
  abstract resolvePayer(payerId: string, input: PayerInput): Promise<PayerDetails>;
  abstract requestPayment(request: PaymentRequest): Promise<PaymentInitiation>;
  /** Demande devenue sans objet (expiration, annulation avant paiement). */
  abstract cancelPayment(paymentId: string): Promise<void>;
  abstract requestRefund(request: RefundRequest): Promise<void>;
  abstract settleDeposit(request: DepositSettlementRequest): Promise<void>;
}
