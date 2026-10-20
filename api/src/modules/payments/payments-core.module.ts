import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingPayments } from '../bookings/ports/booking-payments.port';
import { User } from '../users/entities/user.entity';
import { BullPaymentScheduler } from './bull-payment-scheduler';
import { PaymentRefund } from './entities/payment-refund.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { RefundPart } from './entities/refund-part.entity';
import { PaymentGateway } from './payment-gateway';
import { PaymentScheduler } from './ports/payment-scheduler';
import { FakePaymentProvider } from './providers/fake-payment-provider';
import { PaymentProvider } from './providers/payment-provider';
import { RefundAllocator } from './refund-allocator';

/**
 * Prestataire configuré (D-007). Seul `fake` existe tant que l'agrégateur n'est pas choisi ; la
 * validation d'environnement le refuse en production.
 */
export function paymentProviderFor(config: ConfigService): PaymentProvider {
  const name = config.getOrThrow<string>('PAYMENTS_PROVIDER');
  if (name === 'fake') {
    return new FakePaymentProvider(config.getOrThrow<string>('PAYMENTS_WEBHOOK_SECRET'));
  }
  throw new Error(`Prestataire de paiement inconnu : ${name}`);
}

/**
 * Socle du paiement importé par la Réservation : implémente son port BookingPayments sans
 * dépendre d'elle. Le reste du module (vérifications, versements, routes) est dans PaymentsModule.
 */
@Module({
  imports: [TypeOrmModule.forFeature([PaymentTransaction, PaymentRefund, RefundPart, User])],
  providers: [
    { provide: PaymentProvider, useFactory: paymentProviderFor, inject: [ConfigService] },
    { provide: PaymentScheduler, useClass: BullPaymentScheduler },
    RefundAllocator,
    PaymentGateway,
    { provide: BookingPayments, useExisting: PaymentGateway },
  ],
  exports: [BookingPayments, PaymentProvider, PaymentScheduler, RefundAllocator],
})
export class PaymentsCoreModule {}
