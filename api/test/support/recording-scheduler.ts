import {
  BookingJob,
  BookingScheduler,
  ScheduledJob,
} from '../../src/modules/bookings/ports/booking-scheduler';

/** Planificateur des tests : enregistre les tâches ; le test les exécute quand il le décide. */
export class RecordingScheduler extends BookingScheduler {
  jobs = new Map<string, ScheduledJob>();

  schedule(job: ScheduledJob): Promise<void> {
    this.jobs.set(`${job.job}-${job.targetId}`, job);
    return Promise.resolve();
  }

  cancel(job: BookingJob, targetId: string): Promise<void> {
    this.jobs.delete(`${job}-${targetId}`);
    return Promise.resolve();
  }

  find(job: BookingJob, targetId: string): ScheduledJob | undefined {
    return this.jobs.get(`${job}-${targetId}`);
  }

  clear(): void {
    this.jobs.clear();
  }
}
