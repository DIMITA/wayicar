/**
 * Véhicules ayant une réservation qui occupe le créneau qui chevauche [startAt, endAt[, vus par la
 * recherche (MFC-04). Une seule requête par recherche, quel que soit le nombre de résultats.
 * Implémenté par le module Réservation (BookingsCoreModule, MFC-05).
 */
export abstract class BookedVehicles {
  abstract overlapping(startAt: Date, endAt: Date): Promise<string[]>;
}
