import {
  PaymentJob,
  PaymentScheduler,
  ScheduledPaymentJob,
} from '../../src/modules/payments/ports/payment-scheduler';

/** Tâches de paiement enregistrées ; le test les exécute quand il le décide. */
export class RecordingPaymentScheduler extends PaymentScheduler {
  jobs = new Map<string, ScheduledPaymentJob>();

  schedule(job: ScheduledPaymentJob): Promise<void> {
    this.jobs.set(`${job.job}-${job.targetId}`, job);
    return Promise.resolve();
  }

  find(job: PaymentJob, targetId: string): ScheduledPaymentJob | undefined {
    return this.jobs.get(`${job}-${targetId}`);
  }

  clear(): void {
    this.jobs.clear();
  }
}
