import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingsModule } from '../bookings/bookings.module';
import { Booking } from '../bookings/entities/booking.entity';
import { KycModule } from '../kyc/kyc.module';
import { OtpModule } from '../otp/otp.module';
import { ReferralsModule } from '../referrals/referrals.module';
import { User } from '../users/entities/user.entity';
import { AdminManualTransfersController } from './admin-manual-transfers.controller';
import { AdminPaymentSimulationController } from './admin-payment-simulation.controller';
import { AdminPaymentsController } from './admin-payments.controller';
import { ChargeAttachment } from './charge-attachment.service';
import { ChargeReconciler } from './charge-reconciler';
import { LedgerEntry, LedgerPosting } from './entities/ledger.entity';
import { PaymentRefund } from './entities/payment-refund.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { PayoutAccount, PayoutHold } from './entities/payout-account.entity';
import { Payout } from './entities/payout.entity';
import { Receipt, ReceiptCounter, ReceiptEvent } from './entities/receipt.entity';
import { RefundPart } from './entities/refund-part.entity';
import { RefundRequest } from './entities/refund-request.entity';
import { Wallet, WalletAdjustment, WalletTopUp, WalletWithdrawal } from './entities/wallet.entity';
import { PaymentWebhookEvent } from './entities/webhook-event.entity';
import { MePaymentsController } from './me-payments.controller';
import { PaymentAdminService } from './payment-admin.service';
import { PaymentAnomalies } from './payment-anomalies';
import { PaymentHistoryService } from './payment-history.service';
import { PaymentJobRunner, PaymentWorker } from './payment-jobs';
import { PaymentNotifier } from './payment-notifier';
import { PaymentSimulator } from './payment-simulator';
import { PaymentWebhooksController } from './payment-webhooks.controller';
import { PaymentWebhooksService } from './payment-webhooks.service';
import { PaymentsCoreModule } from './payments-core.module';
import { PayoutAccountsService } from './payout-accounts.service';
import { PayoutsService } from './payouts.service';
import { AdminReceiptsController } from './admin-receipts.controller';
import { InvoicingService } from './invoicing.service';
import { ReceiptDocumentsService } from './receipt-documents.service';
import { ReceiptsService } from './receipts.service';
import { RefundProcessor } from './refund-processor';
import { AdminWalletsController } from './wallet/admin-wallets.controller';
import { MeWalletController } from './wallet/me-wallet.controller';
import { WalletAdminService } from './wallet/wallet-admin.service';
import { WalletTopUpsService } from './wallet/wallet-top-ups.service';
import { WalletWithdrawalsService } from './wallet/wallet-withdrawals.service';

/**
 * Paiement et versements (MFC-06) : vérification des opérations auprès du prestataire, webhooks,
 * journal comptable, remboursements, caution, versements, wallet (MFC-06B), historique et reçus.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      PaymentTransaction,
      PaymentRefund,
      RefundPart,
      RefundRequest,
      LedgerPosting,
      LedgerEntry,
      Payout,
      PayoutAccount,
      PayoutHold,
      PaymentWebhookEvent,
      Receipt,
      ReceiptCounter,
      ReceiptEvent,
      Wallet,
      WalletTopUp,
      WalletWithdrawal,
      WalletAdjustment,
      Booking,
      User,
    ]),
    PaymentsCoreModule,
    BookingsModule,
    KycModule,
    OtpModule,
    ReferralsModule,
  ],
  controllers: [
    MePaymentsController,
    MeWalletController,
    AdminWalletsController,
    PaymentWebhooksController,
    AdminManualTransfersController,
    AdminReceiptsController,
    AdminPaymentsController,
    AdminPaymentSimulationController,
  ],
  providers: [
    WalletTopUpsService,
    WalletWithdrawalsService,
    WalletAdminService,
    ReceiptsService,
    InvoicingService,
    ReceiptDocumentsService,
    PaymentAnomalies,
    PaymentNotifier,
    ChargeReconciler,
    ChargeAttachment,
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
