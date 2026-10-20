import { Injectable, Logger } from '@nestjs/common';
import type { PaymentLine } from '../domain/booking-price';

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
  abstract requestPayment(request: PaymentRequest): Promise<PaymentInitiation>;
  /** Demande devenue sans objet (expiration, annulation avant paiement). */
  abstract cancelPayment(paymentId: string): Promise<void>;
  abstract requestRefund(request: RefundRequest): Promise<void>;
  abstract settleDeposit(request: DepositSettlementRequest): Promise<void>;
}

/**
 * Développement et tests uniquement (PAYMENTS_PROVIDER=fake, interdit en production) : n'appelle
 * aucun prestataire. Les paiements se confirment via /admin/bookings/payments/:id/simulate-….
 */
@Injectable()
export class FakeBookingPayments extends BookingPayments {
  private readonly logger = new Logger('FakePayments');

  requestPayment(request: PaymentRequest): Promise<PaymentInitiation> {
    this.logger.log(
      `Paiement simulé ${request.paymentId} : ${request.amount} XOF (${request.purpose})`,
    );
    return Promise.resolve({ providerReference: `FAKE-${request.paymentId}` });
  }

  cancelPayment(paymentId: string): Promise<void> {
    this.logger.log(`Paiement simulé ${paymentId} annulé`);
    return Promise.resolve();
  }

  requestRefund(request: RefundRequest): Promise<void> {
    this.logger.log(`Remboursement simulé ${request.refundId} : ${request.amount} XOF`);
    return Promise.resolve();
  }

  settleDeposit(request: DepositSettlementRequest): Promise<void> {
    this.logger.log(
      `Caution simulée ${request.settlementId} : ${request.retainedAmount} XOF retenus sur ${request.depositAmount} XOF`,
    );
    return Promise.resolve();
  }
}
