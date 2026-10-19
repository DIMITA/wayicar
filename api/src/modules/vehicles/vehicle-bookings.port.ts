import { Injectable } from '@nestjs/common';

export interface VehicleBookingRef {
  id: string;
  renterId: string;
  startAt: Date;
  endAt: Date;
}

/**
 * Réservations d'un véhicule, vues depuis MFC-03 : calendrier, conflits, archivage, conservation.
 * Implémentation par défaut sans réservation ; remplacée par le module Réservation (MFC-05), qui
 * doit verrouiller la ligne `vehicles` (SELECT … FOR UPDATE) comme le fait le calendrier.
 */
export abstract class VehicleBookings {
  /** Réservations confirmées ou en cours qui chevauchent [startAt, endAt[. */
  abstract overlapping(
    vehicleId: string,
    startAt: Date,
    endAt: Date | null,
  ): Promise<VehicleBookingRef[]>;
  abstract hasActiveOrUpcoming(vehicleId: string, now: Date): Promise<boolean>;
  /** Au moins une location a eu lieu : les données doivent être conservées (MFC-03I §6). */
  abstract hasHistory(vehicleId: string): Promise<boolean>;
}

@Injectable()
export class NoVehicleBookings extends VehicleBookings {
  overlapping(): Promise<VehicleBookingRef[]> {
    return Promise.resolve([]);
  }

  hasActiveOrUpcoming(): Promise<boolean> {
    return Promise.resolve(false);
  }

  hasHistory(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
