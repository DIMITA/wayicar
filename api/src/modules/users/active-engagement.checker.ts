/**
 * Indique si l'utilisateur a une réservation en cours ou un litige ouvert (RM-PROF-006).
 * Implémenté par le module Réservation (BookingsCoreModule, MFC-05) ; un dossier de litige actif
 * (MFC-11) laisse la réservation au statut DISPUTED.
 */
export abstract class ActiveEngagementChecker {
  abstract hasActiveEngagement(userId: string): Promise<boolean>;
}
