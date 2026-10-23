import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { Clock } from '../common/clock/clock';
import { bullConnection, bullPrefix } from '../modules/bookings/bull-booking-scheduler';
import { NotificationScheduler, ScheduledNotificationJob } from './ports/notification-scheduler';

export const NOTIFICATION_QUEUE = 'notifications';
export const NOTIFICATION_SWEEP_JOB = 'NOTIFICATIONS_SWEEP';

/**
 * Tâches BullMQ (Redis). Une tâche par cible et par échéance : une relance ne remplace jamais la
 * tentative en cours. Redis indisponible : l'envoi reste en attente et le balayage le reprend.
 */
@Injectable()
export class BullNotificationScheduler extends NotificationScheduler implements OnModuleDestroy {
  private readonly logger = new Logger('NotificationScheduler');
  readonly queue: Queue;

  constructor(
    config: ConfigService,
    private readonly clock: Clock,
  ) {
    super();
    this.queue = new Queue(NOTIFICATION_QUEUE, {
      connection: { ...bullConnection(config), enableOfflineQueue: false },
      prefix: bullPrefix(config),
      defaultJobOptions: {
        removeOnComplete: true,
        removeOnFail: 1000,
        attempts: 3,
        backoff: { type: 'exponential', delay: 10_000 },
      },
    });
    this.queue.on('error', (error) => this.logger.warn(`Redis : ${error.message}`));
  }

  async schedule({ job, targetId, runAt }: ScheduledNotificationJob): Promise<void> {
    const jobId = `${job}-${targetId}-${runAt.getTime()}`;
    try {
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
