import { Injectable } from '@nestjs/common';

/**
 * Indique si l'utilisateur a une réservation en cours ou un litige ouvert (RM-PROF-006).
 * Implémentation par défaut sans réservation ; remplacée quand les modules Réservation (MFC-05)
 * et Litiges (MFC-11) existent.
 */
export abstract class ActiveEngagementChecker {
  abstract hasActiveEngagement(userId: string): Promise<boolean>;
}

@Injectable()
export class NoEngagementChecker extends ActiveEngagementChecker {
  hasActiveEngagement(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
