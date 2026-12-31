import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { isUniqueViolation } from '../vehicles/vehicles.errors';
import { ChargeReconciler, ChargeSync } from './charge-reconciler';
import { ProviderStatus } from './domain/charge-status';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { PaymentAnomalies } from './payment-anomalies';
import { paymentReferenceMismatch, transactionNotFound } from './payments.errors';
import { PaymentProvider, ProviderOperation } from './providers/payment-provider';
import { WALLET_PROVIDER } from './wallet/wallet-rail';

/**
 * Paiement ouvert dans l'application par le SDK du prestataire : rattache la transaction du
 * prestataire à notre encaissement, puis la vérifie. Une transaction n'est acceptée que si le
 * prestataire confirme qu'elle a été ouverte pour cet encaissement, et une seule fois.
 */
@Injectable()
export class ChargeAttachment {
  constructor(
    @InjectRepository(PaymentTransaction)
    private readonly transactions: Repository<PaymentTransaction>,
    private readonly provider: PaymentProvider,
    private readonly charges: ChargeReconciler,
    private readonly anomalies: PaymentAnomalies,
  ) {}

  /** De quoi ouvrir le SDK ; `sdk` null : le prestataire sollicite lui-même le téléphone. */
  async checkout(payerId: string, bookingPaymentId: string) {
    const charge = await this.owned(payerId, bookingPaymentId);
    return {
      paymentId: charge.bookingPaymentId,
      chargeId: charge.id,
      status: charge.status,
      amount: charge.amount,
      currency: charge.currency,
      expiresAt: charge.expiresAt,
      provider: charge.provider,
      operator: charge.operator,
      sdk: charge.provider === WALLET_PROVIDER ? null : this.provider.checkout(),
    };
  }

  async confirm(payerId: string, bookingPaymentId: string, reference: string): Promise<ChargeSync> {
    return this.attach((await this.owned(payerId, bookingPaymentId)).id, reference);
  }

  /** Lève si le prestataire ne répond pas : l'application ou le webhook doit réessayer. */
  async attach(chargeId: string, reference: string): Promise<ChargeSync> {
    const charge = await this.transactions.findOneBy({ id: chargeId });
    if (!charge) throw transactionNotFound();
    if (charge.providerReference === reference) return this.charges.sync(chargeId);
    const observed = await this.provider.fetch(ProviderOperation.Charge, reference);
    if (observed.chargeId !== chargeId) throw paymentReferenceMismatch();
    // Essai refusé : le locataire peut recommencer dans la même session de paiement.
    if (observed.status === ProviderStatus.Failed) {
      return { status: charge.status, outcome: 'FAILED' };
    }
    if (!(await this.claim(chargeId, reference))) {
      if (observed.status === ProviderStatus.Succeeded) {
        // Payé deux fois : à rembourser par l'équipe, le premier paiement fait foi.
        await this.anomalies.record({
          operation: ProviderOperation.Charge,
          id: `${chargeId} / ${reference}`,
          status: charge.status,
          observed,
          expectedAmount: charge.amount,
        });
      }
    }
    return this.charges.sync(chargeId);
  }

  private async claim(id: string, providerReference: string): Promise<boolean> {
    try {
      const claimed = await this.transactions.update(
        { id, providerReference: IsNull() },
        { providerReference },
      );
      return claimed.affected === 1;
    } catch (error) {
      if (isUniqueViolation(error, 'uq_payment_transactions_provider_reference')) {
        throw paymentReferenceMismatch();
      }
      throw error;
    }
  }

  private async owned(payerId: string, bookingPaymentId: string): Promise<PaymentTransaction> {
    const charge = await this.transactions.findOneBy({ bookingPaymentId, payerId });
    if (!charge) throw transactionNotFound();
    return charge;
  }
}
