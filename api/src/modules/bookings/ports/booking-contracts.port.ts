import type { Booking } from '../entities/booking.entity';

export interface ContractSweep {
  generated: number;
  amended: number;
  expired: number;
  reminded: number;
  archived: number;
}

/**
 * Port vers le module Contrats (MFC-07), implémenté par ContractsCoreModule. La réservation
 * prévient des événements contractuels et n'exige qu'une chose : un contrat (et ses avenants)
 * signé par les deux parties avant le départ (MFC-05F, WF-15).
 */
export abstract class BookingContracts {
  /** Réservation confirmée : génération du contrat (MFC-07 §6 « un contrat unique »). */
  abstract onConfirmed(booking: Booking): Promise<void>;
  /** Modification appliquée : nouvelle version ou avenant (MFC-07C). */
  abstract onAmended(booking: Booking): Promise<void>;
  /** Réservation annulée : les signatures en attente sont annulées (MFC-07B §9 « Annulé »). */
  abstract onCancelled(booking: Booking): Promise<void>;
  abstract isSignedByBothParties(booking: Booking): Promise<boolean>;
  /** Rattrapage périodique : contrats et avenants manquants, échéances, rappels, archivage. */
  abstract sweep(): Promise<ContractSweep>;
}
