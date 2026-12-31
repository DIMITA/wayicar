import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingPayments } from '../bookings/ports/booking-payments.port';
import { ComplianceCoreModule } from '../compliance/compliance-core.module';
import { User } from '../users/entities/user.entity';
import { BullPaymentScheduler } from './bull-payment-scheduler';
import { Company, CompanyMember } from '../companies/entities/company.entity';
import { CompanyInvoicesService } from './company/company-invoices.service';
import { CompanyRail } from './company/company-rail';
import { CompanyInvoice } from './entities/company-invoice.entity';
import { ManualTransfer } from './entities/manual-transfer.entity';
import { LedgerEntry } from './entities/ledger.entity';
import { Wallet, WalletCredit } from './entities/wallet.entity';
import { PaymentRefund } from './entities/payment-refund.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { RefundPart } from './entities/refund-part.entity';
import { ManualTransfersService } from './manual-transfers.service';
import { PaymentGateway } from './payment-gateway';
import { PaymentLedger } from './payment-ledger';
import { PaymentScheduler } from './ports/payment-scheduler';
import { FakePaymentProvider } from './providers/fake-payment-provider';
import { KkiapayPaymentProvider } from './providers/kkiapay-payment-provider';
import { ManualTransferDesk } from './providers/manual-transfer-desk';
import { PaymentProvider } from './providers/payment-provider';
import { RefundAllocator } from './refund-allocator';
import { WalletCreditsService } from './wallet/wallet-credits.service';
import { WalletNotifier } from './wallet/wallet-notifier';
import { PaymentVerifier, WalletRail } from './wallet/wallet-rail';
import { WalletStore } from './wallet/wallet-store';

/** Prestataire configuré ; la validation d'environnement refuse `fake` en production. */
export function paymentProviderFor(
  config: ConfigService,
  desk: ManualTransferDesk,
): PaymentProvider {
  const name = config.getOrThrow<string>('PAYMENTS_PROVIDER');
  if (name === 'fake') {
    return new FakePaymentProvider(config.getOrThrow<string>('PAYMENTS_WEBHOOK_SECRET'));
  }
  if (name === 'kkiapay') {
    return new KkiapayPaymentProvider(
      {
        publicKey: config.getOrThrow<string>('KKIAPAY_PUBLIC_KEY'),
        privateKey: config.getOrThrow<string>('KKIAPAY_PRIVATE_KEY'),
        secretKey: config.getOrThrow<string>('KKIAPAY_SECRET_KEY'),
        webhookSecret: config.getOrThrow<string>('PAYMENTS_WEBHOOK_SECRET'),
        sandbox: config.getOrThrow<boolean>('KKIAPAY_SANDBOX'),
      },
      desk,
    );
  }
  throw new Error(`Prestataire de paiement inconnu : ${name}`);
}

/**
 * Socle du paiement importé par la Réservation : implémente son port BookingPayments sans
 * dépendre d'elle. Le reste du module (vérifications, versements, routes) est dans PaymentsModule.
 */
@Module({
  imports: [
    ComplianceCoreModule,
    TypeOrmModule.forFeature([
      PaymentTransaction,
      PaymentRefund,
      RefundPart,
      ManualTransfer,
      LedgerEntry,
      Wallet,
      WalletCredit,
      Company,
      CompanyMember,
      CompanyInvoice,
      User,
    ]),
  ],
  providers: [
    {
      provide: PaymentProvider,
      useFactory: paymentProviderFor,
      inject: [ConfigService, ManualTransferDesk],
    },
    ManualTransfersService,
    { provide: ManualTransferDesk, useExisting: ManualTransfersService },
    { provide: PaymentScheduler, useClass: BullPaymentScheduler },
    RefundAllocator,
    PaymentLedger,
    WalletStore,
    WalletNotifier,
    WalletCreditsService,
    WalletRail,
    CompanyRail,
    CompanyInvoicesService,
    PaymentVerifier,
    PaymentGateway,
    { provide: BookingPayments, useExisting: PaymentGateway },
  ],
  exports: [
    BookingPayments,
    ComplianceCoreModule,
    PaymentProvider,
    PaymentScheduler,
    RefundAllocator,
    ManualTransfersService,
    PaymentLedger,
    WalletStore,
    WalletNotifier,
    WalletCreditsService,
    WalletRail,
    CompanyRail,
    CompanyInvoicesService,
    PaymentVerifier,
  ],
})
export class PaymentsCoreModule {}
