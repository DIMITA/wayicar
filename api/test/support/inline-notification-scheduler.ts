import { NotificationJobRunner } from '../../src/notifications/notification-jobs';
import {
  NotificationScheduler,
  ScheduledNotificationJob,
} from '../../src/notifications/ports/notification-scheduler';
import { FakeClock } from './clock';

/**
 * Planificateur des tests : une tâche due s'exécute tout de suite, dans la requête ; une tâche
 * future (relance, heures de silence, campagne planifiée) attend `runDue()` après `clock.advance`.
 */
export class InlineNotificationScheduler extends NotificationScheduler {
  private runner: NotificationJobRunner | null = null;
  pending: ScheduledNotificationJob[] = [];

  constructor(private readonly clock: FakeClock) {
    super();
  }

  attach(runner: NotificationJobRunner): void {
    this.runner = runner;
  }

  async schedule(job: ScheduledNotificationJob): Promise<void> {
    if (this.runner && job.runAt.getTime() <= this.clock.now().getTime()) {
      await this.runner.run(job.job, job.targetId);
      return;
    }
    this.pending.push(job);
  }

  async runDue(): Promise<void> {
    const now = this.clock.now().getTime();
    const due = this.pending.filter((job) => job.runAt.getTime() <= now);
    this.pending = this.pending.filter((job) => job.runAt.getTime() > now);
    for (const job of due) await this.runner!.run(job.job, job.targetId);
  }

  clear(): void {
    this.pending = [];
  }
}
