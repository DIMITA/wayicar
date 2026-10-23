import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker } from 'bullmq';
import { bullConnection, bullPrefix } from '../modules/bookings/bull-booking-scheduler';
import { SettingsService } from '../settings/settings.service';
import {
  BullNotificationScheduler,
  NOTIFICATION_QUEUE,
  NOTIFICATION_SWEEP_JOB,
} from './bull-notification-scheduler';
import { CampaignsService } from './campaigns.service';
import { NotificationDeliverer } from './notification-deliverer';
import { NotificationJob, NotificationScheduler } from './ports/notification-scheduler';

/** Exécution des tâches : chacune relit l'état et ne fait rien s'il a changé. */
@Injectable()
export class NotificationJobRunner {
  constructor(
    private readonly deliverer: NotificationDeliverer,
    private readonly campaigns: CampaignsService,
  ) {}

  async run(job: NotificationJob, targetId: string): Promise<void> {
    switch (job) {
      case NotificationJob.Deliver:
        return this.deliverer.deliver(targetId);
      case NotificationJob.RunCampaign:
        return this.campaigns.run(targetId);
    }
  }

  /** Rattrapage : envois dus dont la tâche a été perdue, campagnes interrompues. */
  async sweep() {
    return {
      deliveries: await this.deliverer.sweep(),
      campaigns: await this.campaigns.sweep(),
    };
  }
}

/** Consommateur BullMQ, démarré seulement avec le planificateur Redis (pas dans les tests). */
@Injectable()
export class NotificationWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('NotificationWorker');
  private worker: Worker | null = null;

  constructor(
    private readonly scheduler: NotificationScheduler,
    private readonly runner: NotificationJobRunner,
    private readonly config: ConfigService,
    private readonly settings: SettingsService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!(this.scheduler instanceof BullNotificationScheduler)) return;
    this.worker = new Worker(
      NOTIFICATION_QUEUE,
      async (job) => {
        if (job.name === NOTIFICATION_SWEEP_JOB) await this.runner.sweep();
        else
          await this.runner.run(
            job.name as NotificationJob,
            (job.data as { targetId: string }).targetId,
          );
      },
      {
        connection: { ...bullConnection(this.config), maxRetriesPerRequest: null },
        prefix: bullPrefix(this.config),
        concurrency: 10,
      },
    );
    this.worker.on('failed', (job, error) =>
      this.logger.error(`Tâche ${job?.id ?? '?'} en échec : ${error.message}`),
    );
    this.worker.on('error', (error) => this.logger.warn(`Redis : ${error.message}`));
    try {
      await this.scheduler.queue.upsertJobScheduler(
        'notifications-sweep',
        { every: this.settings.get('notifications.sweepIntervalMinutes') * 60_000 },
        { name: NOTIFICATION_SWEEP_JOB },
      );
    } catch (error) {
      this.logger.warn(`Balayage périodique non planifié : ${String(error)}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }
}
