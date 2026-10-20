import { Injectable } from '@nestjs/common';

/**
 * Véhicules ayant une réservation confirmée ou en cours qui chevauche [startAt, endAt[, vus par la
 * recherche (MFC-04). Une seule requête par recherche, quel que soit le nombre de résultats.
 * Implémentation par défaut sans réservation ; remplacée par le module Réservation (MFC-05).
 */
export abstract class BookedVehicles {
  abstract overlapping(startAt: Date, endAt: Date): Promise<string[]>;
}

@Injectable()
export class NoBookedVehicles extends BookedVehicles {
  overlapping(): Promise<string[]> {
    return Promise.resolve([]);
  }
}
