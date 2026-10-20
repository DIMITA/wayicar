/** Tâches différées d'une réservation ou d'une modification (MFC-05B §6, MFC-05E §10, RG-PAY-04). */
export enum BookingJob {
  OwnerResponse = 'OWNER_RESPONSE',
  PaymentDeadline = 'PAYMENT_DEADLINE',
  ChangeDeadline = 'CHANGE_DEADLINE',
  CheckInReminder = 'CHECK_IN_REMINDER',
  LateReturn = 'LATE_RETURN',
  DepositRelease = 'DEPOSIT_RELEASE',
}

export interface ScheduledJob {
  job: BookingJob;
  /** Réservation, ou modification pour CHANGE_DEADLINE. */
  targetId: string;
  runAt: Date;
}

/**
 * Planificateur des échéances. Chaque tâche est rejouable sans effet de bord : elle relit l'état
 * et ne fait rien si la réservation a changé. Les lectures appliquent aussi les échéances, et un
 * balayage périodique rattrape une tâche perdue.
 */
export abstract class BookingScheduler {
  /** Remplace la tâche du même type déjà prévue pour la cible. */
  abstract schedule(job: ScheduledJob): Promise<void>;
  abstract cancel(job: BookingJob, targetId: string): Promise<void>;
}
