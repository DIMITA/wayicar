import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { Clock } from '../../common/clock/clock';
import { BookingJob, BookingScheduler, ScheduledJob } from './ports/booking-scheduler';

export const BOOKING_QUEUE = 'bookings';
export const SWEEP_JOB = 'SWEEP';

export const jobIdOf = (job: BookingJob, targetId: string) => `${job}-${targetId}`;

export function bullConnection(config: ConfigService) {
  return { url: config.getOrThrow<string>('REDIS_URL') };
}

export const bullPrefix = (config: ConfigService) =>
  `wayicar-${config.get<string>('NODE_ENV') ?? 'development'}`;

/**
 * Tâches différées BullMQ (Redis), une par cible et par type (identifiant `TYPE-cible`).
 * Une panne Redis ne bloque pas la réservation : l'erreur est journalisée, et les lectures puis le
 * balayage appliquent l'échéance.
 */
@Injectable()
export class BullBookingScheduler extends BookingScheduler implements OnModuleDestroy {
  private readonly logger = new Logger('BookingScheduler');
  readonly queue: Queue;

  constructor(
    config: ConfigService,
    private readonly clock: Clock,
  ) {
    super();
    this.queue = new Queue(BOOKING_QUEUE, {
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

  async schedule({ job, targetId, runAt }: ScheduledJob): Promise<void> {
    const jobId = jobIdOf(job, targetId);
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

  async cancel(job: BookingJob, targetId: string): Promise<void> {
    try {
      await this.queue.remove(jobIdOf(job, targetId));
    } catch (error) {
      this.logger.warn(`Tâche ${jobIdOf(job, targetId)} non annulée : ${String(error)}`);
    }
  }

  onModuleDestroy(): Promise<void> {
    return this.queue.close();
  }
}
