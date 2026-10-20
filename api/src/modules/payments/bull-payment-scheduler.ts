import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { Clock } from '../../common/clock/clock';
import { bullConnection, bullPrefix } from '../bookings/bull-booking-scheduler';
import { PaymentScheduler, ScheduledPaymentJob } from './ports/payment-scheduler';

export const PAYMENT_QUEUE = 'payments';
export const PAYMENT_SWEEP_JOB = 'PAYMENTS_SWEEP';

/** Tâches de paiement sur BullMQ (Redis), une par cible et par type. */
@Injectable()
export class BullPaymentScheduler extends PaymentScheduler implements OnModuleDestroy {
  private readonly logger = new Logger('PaymentScheduler');
  readonly queue: Queue;

  constructor(
    config: ConfigService,
    private readonly clock: Clock,
  ) {
    super();
    this.queue = new Queue(PAYMENT_QUEUE, {
      connection: { ...bullConnection(config), enableOfflineQueue: false },
      prefix: bullPrefix(config),
      defaultJobOptions: {
        removeOnComplete: true,
        removeOnFail: 1000,
        attempts: 5,
        backoff: { type: 'exponential', delay: 30_000 },
      },
    });
    this.queue.on('error', (error) => this.logger.warn(`Redis : ${error.message}`));
  }

  async schedule({ job, targetId, runAt }: ScheduledPaymentJob): Promise<void> {
    const jobId = `${job}-${targetId}`;
    try {
      await this.queue.remove(jobId);
      await this.queue.add(
        job,
        { targetId },
        { jobId, delay: Math.max(0, runAt.getTime() - this.clock.now().getTime()) },
      );
    } catch (error) {
      this.logger.warn(`Tâche ${jobId} non planifiée : ${String(error)}`);
    }
  }

  onModuleDestroy(): Promise<void> {
    return this.queue.close();
  }
}
