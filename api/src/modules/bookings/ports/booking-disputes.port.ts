import type { EntityManager } from 'typeorm';
import type { ClientContext } from '../../../common/auth/auth-user';
import type { Booking } from '../entities/booking.entity';

export type DisputeOpenerRole = 'RENTER' | 'OWNER' | 'SUPPORT' | 'ADMIN';

export interface OpenedDispute {
  booking: Booking;
  openedById: string;
  openedByRole: DisputeOpenerRole;
  /** RETURN_CLAIM : frais du retour contestés par le locataire (MFC-08E, D-056). */
  source: 'MANUAL' | 'RETURN_CLAIM';
  category: string;
  description: string;
  claimedAmount: number | null;
  client?: ClientContext | null;
}

export interface CreatedDispute {
  id: string;
  reference: string;
}

/** Décision validée, prête à être appliquée à la caution et aux paiements (MFC-11D §5). */
export interface DecisionOrder {
  disputeId: string;
  bookingId: string;
  actorId: string | null;
  retainedDepositAmount: number;
  renterRefundAmount: number;
  comment: string;
}

export type ExecutionResult = { paymentIds: string[] } | { error: string };

export interface DisputeSweep {
  escalated: number;
  infoExpired: number;
  lapsed: number;
  closed: number;
  anonymized: number;
}

/**
 * Port vers le module Litiges (MFC-11) : dossier, preuves, médiation, décision. La réservation
 * porte le statut DISPUTED et gèle la caution (RG-PAY-05) ; elle applique la décision que le
 * dossier lui confie (BookingDisputeService.executeDecision).
 */
export abstract class BookingDisputes {
  /** Crée le dossier dans la transaction de l'ouverture : une règle violée l'annule. */
  abstract opened(dispute: OpenedDispute, manager: EntityManager): Promise<CreatedDispute>;
  /** Réserve l'exécution d'une décision (une seule fois) ; null si rien n'est à exécuter. */
  abstract claimExecution(disputeId: string): Promise<DecisionOrder | null>;
  abstract executed(disputeId: string, result: ExecutionResult): Promise<void>;
  /** Décisions dont le délai de recours est passé, ou acceptées par les deux parties. */
  abstract dueExecutions(): Promise<string[]>;
  /** Échéances : SLA dépassés, compléments sans réponse, clôtures, fin de conservation. */
  abstract sweep(): Promise<DisputeSweep>;
}
