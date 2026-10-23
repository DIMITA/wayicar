import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker } from 'bullmq';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { BookingStatus } from './domain/booking-status';
import { BookingChangesService } from './booking-changes.service';
import { BookingDisputeService } from './booking-dispute.service';
import { BookingExpiry } from './booking-expiry';
import { BookingNotifier } from './booking-notifier';
import { BookingTimers } from './booking-timers';
import { BookingStore } from './booking.store';
import {
  BOOKING_QUEUE,
  BullBookingScheduler,
  bullConnection,
  bullPrefix,
  SWEEP_JOB,
} from './bull-booking-scheduler';
import { BookingContracts, ContractSweep } from './ports/booking-contracts.port';
import { BookingDisputes, DisputeSweep } from './ports/booking-disputes.port';
import { BookingReviews, ReviewSweep } from './ports/booking-reviews.port';
import { BookingJob, BookingScheduler } from './ports/booking-scheduler';

/** Exécution des tâches différées : chacune relit l'état et ne fait rien s'il a changé. */
@Injectable()
export class BookingJobRunner {
  constructor(
    private readonly store: BookingStore,
    private readonly expiry: BookingExpiry,
    private readonly changes: BookingChangesService,
    private readonly disputes: BookingDisputeService,
    private readonly notifier: BookingNotifier,
    private readonly timers: BookingTimers,
    private readonly contracts: BookingContracts,
    private readonly reviews: BookingReviews,
    private readonly disputeFiles: BookingDisputes,
    private readonly clock: Clock,
  ) {}

  async run(job: BookingJob, targetId: string): Promise<void> {
    switch (job) {
      case BookingJob.OwnerResponse:
      case BookingJob.PaymentDeadline:
        await this.expiry.refresh(await this.store.getById(targetId));
        return;
      case BookingJob.ChangeDeadline:
        await this.changes.expireIfDue(targetId);
        return;
      case BookingJob.CheckInReminder:
        return this.checkInReminder(targetId);
      case BookingJob.LateReturn:
        return this.lateReturn(targetId);
      case BookingJob.DepositRelease:
        await this.disputes.releaseDepositIfDue(targetId);
        return;
    }
  }

  /** Rattrapage : échéances dont la tâche a été perdue (panne Redis, redémarrage). */
  async sweep(): Promise<{
    expired: number;
    changes: number;
    deposits: number;
    contracts: ContractSweep;
    reviews: ReviewSweep;
    disputes: DisputeSweep & { executed: number };
  }> {
    return {
      expired: await this.expiry.sweep(),
      changes: await this.changes.sweep(),
      deposits: await this.disputes.releaseDueDeposits(),
      contracts: await this.contracts.sweep(),
      reviews: await this.reviews.sweep(),
      disputes: {
        ...(await this.disputeFiles.sweep()),
        executed: await this.disputes.executeDueDecisions(),
      },
    };
  }

  private async checkInReminder(id: string): Promise<void> {
    const booking = await this.store.getById(id);
    if (booking.status === BookingStatus.Confirmed) await this.notifier.checkInReminder(booking);
  }

  private async lateReturn(id: string): Promise<void> {
    const booking = await this.store.getById(id);
    const late =
      booking.status === BookingStatus.InProgress &&
      this.clock.now() >= this.timers.lateReturnAt(booking);
    if (!late) return;
    await this.store.record(id, {
      type: 'LATE_RETURN',
      actorId: null,
      details: { endAt: booking.endAt },
    });
    await this.notifier.lateReturn(booking);
  }
}

/** Consommateur BullMQ, démarré seulement avec le planificateur Redis (pas dans les tests). */
@Injectable()
export class BookingWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('BookingWorker');
  private worker: Worker | null = null;

  constructor(
    private readonly scheduler: BookingScheduler,
    private readonly runner: BookingJobRunner,
    private readonly config: ConfigService,
    private readonly settings: SettingsService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!(this.scheduler instanceof BullBookingScheduler)) return;
    this.worker = new Worker(
      BOOKING_QUEUE,
      async (job) => {
        if (job.name === SWEEP_JOB) await this.runner.sweep();
        else
          await this.runner.run(
            job.name as BookingJob,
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
        'bookings-sweep',
        { every: this.settings.get('bookings.sweepIntervalMinutes') * 60_000 },
        { name: SWEEP_JOB },
      );
    } catch (error) {
      this.logger.warn(`Balayage périodique non planifié : ${String(error)}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }
}
