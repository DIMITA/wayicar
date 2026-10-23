/** Tâches des notifications : un envoi (première tentative, relance, fin des heures de silence) ou une campagne. */
export enum NotificationJob {
  Deliver = 'DELIVER',
  RunCampaign = 'RUN_CAMPAIGN',
}

export interface ScheduledNotificationJob {
  job: NotificationJob;
  targetId: string;
  runAt: Date;
}

/**
 * Exécution asynchrone (MFC-09 §8). Chaque tâche relit l'état et ne fait rien s'il a changé ;
 * le balayage périodique rattrape une tâche perdue.
 */
export abstract class NotificationScheduler {
  abstract schedule(job: ScheduledNotificationJob): Promise<void>;
}
