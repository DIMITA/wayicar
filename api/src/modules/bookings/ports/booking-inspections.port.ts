export type InspectionPhase = 'CHECK_IN' | 'CHECK_OUT';

/** Sort de la caution au regard des frais du retour (MFC-08E, D-056). */
export type DepositDecision =
  /** Une demande de frais attend la réponse du locataire, ou est contestée. */
  { hold: true } | { hold: false; retainedAmount: number };

/**
 * Port vers les états des lieux (MFC-08) : photos guidées, relevés, signatures, comparaison et
 * frais du retour. Les états des lieux pilotent la remise et la restitution par
 * BookingHandoverService ; la réservation les interroge par ce port.
 */
export abstract class BookingInspections {
  /** Éléments obligatoires manquants ; vide quand l'état des lieux est complet (MFC-08A §6). */
  abstract missingItems(bookingId: string, phase: InspectionPhase): Promise<string[]>;
  /**
   * Lu au moment de restituer la caution. Une demande sans réponse à l'échéance est close ici
   * (« sans réponse, la retenue sera appliquée »).
   */
  abstract depositDecision(bookingId: string): Promise<DepositDecision>;
}
