import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingsModule } from '../bookings/bookings.module';
import { Booking } from '../bookings/entities/booking.entity';
import { KycModule } from '../kyc/kyc.module';
import { OtpModule } from '../otp/otp.module';
import { User } from '../users/entities/user.entity';
import { AdminPaymentSimulationController } from './admin-payment-simulation.controller';
import { AdminPaymentsController } from './admin-payments.controller';
import { ChargeReconciler } from './charge-reconciler';
import { LedgerEntry, LedgerPosting } from './entities/ledger.entity';
import { PaymentRefund } from './entities/payment-refund.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { PayoutAccount, PayoutHold } from './entities/payout-account.entity';
import { Payout } from './entities/payout.entity';
import { Receipt, ReceiptCounter } from './entities/receipt.entity';
import { RefundPart } from './entities/refund-part.entity';
import { PaymentWebhookEvent } from './entities/webhook-event.entity';
import { MePaymentsController } from './me-payments.controller';
import { PaymentAdminService } from './payment-admin.service';
import { PaymentAnomalies } from './payment-anomalies';
import { PaymentHistoryService } from './payment-history.service';
import { PaymentJobRunner, PaymentWorker } from './payment-jobs';
import { PaymentLedger } from './payment-ledger';
import { PaymentNotifier } from './payment-notifier';
import { PaymentSimulator } from './payment-simulator';
import { PaymentWebhooksController } from './payment-webhooks.controller';
import { PaymentWebhooksService } from './payment-webhooks.service';
import { PaymentsCoreModule } from './payments-core.module';
import { PayoutAccountsService } from './payout-accounts.service';
import { PayoutsService } from './payouts.service';
import { ReceiptsService } from './receipts.service';
import { RefundProcessor } from './refund-processor';

/**
 * Paiement et versements (MFC-06) : vérification des opérations auprès du prestataire, webhooks,
 * journal comptable, remboursements, caution, versements, historique et reçus. Le portefeuille
 * (MFC-06B) et la conformité AML (MFC-06H) relèvent des phases 2 et 3 (§1.4, §1.5).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      PaymentTransaction,
      PaymentRefund,
      RefundPart,
      LedgerPosting,
      LedgerEntry,
      Payout,
      PayoutAccount,
      PayoutHold,
      PaymentWebhookEvent,
      Receipt,
      ReceiptCounter,
      Booking,
      User,
    ]),
    PaymentsCoreModule,
    BookingsModule,
    KycModule,
    OtpModule,
  ],
  controllers: [
    MePaymentsController,
    PaymentWebhooksController,
    AdminPaymentsController,
    AdminPaymentSimulationController,
  ],
  providers: [
    PaymentLedger,
    ReceiptsService,
    PaymentAnomalies,
    PaymentNotifier,
    ChargeReconciler,
    RefundProcessor,
    PayoutAccountsService,
    PayoutsService,
    PaymentWebhooksService,
    PaymentHistoryService,
    PaymentAdminService,
    PaymentSimulator,
    PaymentJobRunner,
    PaymentWorker,
  ],
})
export class PaymentsModule {}
