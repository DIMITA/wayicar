/** Tâches différées du paiement. Chacune relit l'état : la rejouer ne produit aucun second effet. */
export enum PaymentJob {
  /** Vérification d'un encaissement auprès du prestataire ; planifiée aussi à son échéance. */
  VerifyCharge = 'VERIFY_CHARGE',
  /** Soumission des parts d'un remboursement au prestataire. */
  ExecuteRefund = 'EXECUTE_REFUND',
}

export interface ScheduledPaymentJob {
  job: PaymentJob;
  targetId: string;
  runAt: Date;
}

/**
 * Planificateur des tâches de paiement. Une tâche perdue (panne Redis) est rattrapée par le
 * balayage périodique.
 */
export abstract class PaymentScheduler {
  /** Remplace la tâche du même type déjà prévue pour la cible. */
  abstract schedule(job: ScheduledPaymentJob): Promise<void>;
}
