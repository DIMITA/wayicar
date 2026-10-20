/**
 * Indique si l'utilisateur a une réservation en cours ou un litige ouvert (RM-PROF-006).
 * Implémenté par le module Réservation (BookingsCoreModule, MFC-05) ; le litige y est porté par
 * le statut DISPUTED en attendant le module Litiges (MFC-11).
 */
export abstract class ActiveEngagementChecker {
  abstract hasActiveEngagement(userId: string): Promise<boolean>;
}
