import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Worker } from 'bullmq';
import { In, IsNull, MoreThan, Not, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { PeriodicTasks } from '../../common/jobs/periodic-tasks';
import { SettingsService } from '../../settings/settings.service';
import { bullConnection, bullPrefix } from '../bookings/bull-booking-scheduler';
import { BullPaymentScheduler, PAYMENT_QUEUE, PAYMENT_SWEEP_JOB } from './bull-payment-scheduler';
import { ChargeReconciler } from './charge-reconciler';
import { ChargeStatus } from './domain/charge-status';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { ReferralsService } from '../referrals/referrals.service';
import { PayoutsService } from './payouts.service';
import { PaymentJob, PaymentScheduler } from './ports/payment-scheduler';
import { ReceiptDocumentsService } from './receipt-documents.service';
import { RefundProcessor } from './refund-processor';
import { CompanyInvoicesService } from './company/company-invoices.service';
import { WalletCreditsService } from './wallet/wallet-credits.service';
import { WalletTopUpsService } from './wallet/wallet-top-ups.service';
import { WalletWithdrawalsService } from './wallet/wallet-withdrawals.service';

const HOUR_MS = 3_600_000;

export interface SweepReport {
  chargesChecked: number;
  chargesDelivered: number;
  refundsProcessed: number;
  refundsDelivered: number;
  payoutsChecked: number;
  walletOperationsChecked: number;
  creditsExpired: number;
  referralsRewarded: number;
  receiptsSent: number;
  companyInvoicesIssued: number;
  payoutsSubmitted: number;
}

/** Tâches et balayage : chaque étape relit l'état et ne fait rien s'il a déjà changé. */
@Injectable()
export class PaymentJobRunner {
  private readonly logger = new Logger('PaymentJobs');

  constructor(
    @InjectRepository(PaymentTransaction)
    private readonly transactions: Repository<PaymentTransaction>,
    private readonly charges: ChargeReconciler,
    private readonly refunds: RefundProcessor,
    private readonly payouts: PayoutsService,
    private readonly topUps: WalletTopUpsService,
    private readonly withdrawals: WalletWithdrawalsService,
    private readonly credits: WalletCreditsService,
    private readonly companyInvoices: CompanyInvoicesService,
    private readonly referrals: ReferralsService,
    private readonly documents: ReceiptDocumentsService,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async run(job: PaymentJob, targetId: string): Promise<void> {
    switch (job) {
      case PaymentJob.VerifyCharge:
        await this.charges.sync(targetId);
        return;
      case PaymentJob.ExecuteRefund:
        await this.refunds.execute(targetId);
        return;
    }
  }

  /**
   * Rattrapage : sessions ouvertes ou échues, encaissements tardifs, rappels non transmis,
   * remboursements et versements en cours, puis versements dus (MFC-06E « calendrier configuré »).
   */
  async sweep(): Promise<SweepReport> {
    const report: SweepReport = {
      chargesChecked: 0,
      chargesDelivered: 0,
      refundsProcessed: 0,
      refundsDelivered: 0,
      payoutsChecked: 0,
      walletOperationsChecked: 0,
      creditsExpired: 0,
      referralsRewarded: 0,
      receiptsSent: 0,
      companyInvoicesIssued: 0,
      payoutsSubmitted: 0,
    };
    for (const charge of await this.chargesToCheck()) {
      await this.safely(`encaissement ${charge.id}`, () => this.charges.sync(charge.id));
      report.chargesChecked += 1;
    }
    for (const charge of await this.charges.undelivered()) {
      await this.safely(`rappel ${charge.id}`, () => this.charges.deliver(charge));
      report.chargesDelivered += 1;
    }
    for (const refund of await this.refunds.open()) {
      await this.safely(`remboursement ${refund.id}`, async () => {
        await this.refunds.execute(refund.id);
        for (const part of await this.refunds.submittedParts(refund.id)) {
          await this.refunds.syncPart(part.id);
        }
      });
      report.refundsProcessed += 1;
    }
    for (const refund of await this.refunds.undelivered()) {
      await this.safely(`rappel ${refund.id}`, () => this.refunds.deliver(refund));
      report.refundsDelivered += 1;
    }
    for (const payout of await this.payouts.inProgress()) {
      await this.safely(`versement ${payout.id}`, () => this.payouts.sync(payout.id));
      report.payoutsChecked += 1;
    }
    for (const topUp of await this.topUps.toCheck()) {
      await this.safely(`rechargement ${topUp.id}`, () => this.topUps.sync(topUp.id));
      report.walletOperationsChecked += 1;
    }
    for (const withdrawal of await this.withdrawals.open()) {
      await this.safely(`retrait ${withdrawal.id}`, () => this.withdrawals.resume(withdrawal));
      report.walletOperationsChecked += 1;
    }
    await this.safely('avoirs échus', async () => {
      report.creditsExpired = await this.credits.expireDue();
    });
    await this.safely('parrainages', async () => {
      report.referralsRewarded = await this.referrals.settleDue();
    });
    await this.safely('factures des entreprises', async () => {
      report.companyInvoicesIssued = await this.companyInvoices.runDue();
    });
    await this.safely('envoi des documents', async () => {
      report.receiptsSent = await this.documents.sendPending();
    });
    report.payoutsSubmitted = await this.payouts.runAll();
    return report;
  }

  private async chargesToCheck(): Promise<PaymentTransaction[]> {
    const watchSince = new Date(
      this.clock.now().getTime() - this.settings.get('payments.lateCaptureWatchHours') * HOUR_MS,
    );
    return this.transactions.find({
      where: [
        { status: In([ChargeStatus.Initiated, ChargeStatus.Pending]) },
        {
          status: In([ChargeStatus.Timeout, ChargeStatus.Cancelled]),
          providerReference: Not(IsNull()),
          closedAt: MoreThan(watchSince),
        },
      ],
    });
  }

  private async safely(label: string, action: () => Promise<unknown>): Promise<void> {
    try {
      await action();
    } catch (error) {
      this.logger.error(`Balayage, ${label} : ${String(error)}`);
    }
  }
}

/** Consommateur BullMQ, démarré seulement avec le planificateur Redis (pas dans les tests). */
@Injectable()
export class PaymentWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('PaymentWorker');
  private worker: Worker | null = null;

  constructor(
    private readonly scheduler: PaymentScheduler,
    private readonly runner: PaymentJobRunner,
    private readonly periodic: PeriodicTasks,
    private readonly config: ConfigService,
    private readonly settings: SettingsService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!(this.scheduler instanceof BullPaymentScheduler)) return;
    this.worker = new Worker(
      PAYMENT_QUEUE,
      async (job) => {
        if (job.name === PAYMENT_SWEEP_JOB) {
          await this.runner.sweep();
          await this.periodic.runAll();
        } else
          await this.runner.run(
            job.name as PaymentJob,
            (job.data as { targetId: string }).targetId,
          );
      },
      {
        connection: { ...bullConnection(this.config), maxRetriesPerRequest: null },
        prefix: bullPrefix(this.config),
      },
    );
    this.worker.on('failed', (job, error) =>
      this.logger.error(`Tâche ${job?.id ?? '?'} en échec : ${error.message}`),
    );
    this.worker.on('error', (error) => this.logger.warn(`Redis : ${error.message}`));
    try {
      await this.scheduler.queue.upsertJobScheduler(
        'payments-sweep',
        { every: this.settings.get('payments.sweepIntervalMinutes') * 60_000 },
        { name: PAYMENT_SWEEP_JOB },
      );
    } catch (error) {
      this.logger.warn(`Balayage des paiements non planifié : ${String(error)}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }
}
