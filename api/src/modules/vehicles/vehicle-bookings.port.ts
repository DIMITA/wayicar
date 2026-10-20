import type { EntityManager } from 'typeorm';

export interface VehicleBookingRef {
  id: string;
  renterId: string;
  startAt: Date;
  endAt: Date;
}

/**
 * Réservations d'un véhicule, vues depuis MFC-03 : calendrier, conflits, archivage, conservation.
 * Implémenté par le module Réservation (BookingsCoreModule, MFC-05). Les écritures de réservation
 * verrouillent la ligne `vehicles` (SELECT … FOR UPDATE) comme le fait le calendrier.
 */
export abstract class VehicleBookings {
  /** Réservations qui occupent le créneau (demande, paiement attendu, confirmée, en cours) et chevauchent [startAt, endAt[. */
  /** `manager` : lecture dans la transaction qui tient le verrou du véhicule. */
  abstract overlapping(
    vehicleId: string,
    startAt: Date,
    endAt: Date | null,
    manager?: EntityManager,
  ): Promise<VehicleBookingRef[]>;
  abstract hasActiveOrUpcoming(vehicleId: string, now: Date): Promise<boolean>;
  /** Au moins une location a eu lieu : les données doivent être conservées (MFC-03I §6). */
  abstract hasHistory(vehicleId: string): Promise<boolean>;
}
