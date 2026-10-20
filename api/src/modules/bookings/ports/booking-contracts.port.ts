import { Injectable } from '@nestjs/common';
import type { Booking } from '../entities/booking.entity';

/**
 * Port vers le module Contrats (MFC-07) : génération et signature électronique.
 * La réservation n'exige qu'une chose : un contrat signé par les deux parties avant le départ
 * (MFC-05F, WF-15).
 */
export abstract class BookingContracts {
  /** Réservation confirmée : MFC-07 génère le contrat (MFC-07 §6 « un contrat unique »). */
  abstract onConfirmed(booking: Booking): Promise<void>;
  /** Toute modification importante génère un avenant (MFC-05F §6). */
  abstract onAmended(booking: Booking): Promise<void>;
  abstract isSignedByBothParties(booking: Booking): Promise<boolean>;
}

/**
 * En attendant MFC-07 : les conditions de location sont acceptées explicitement par le locataire
 * à la demande (`acceptRentalTerms`, horodaté) et par le propriétaire à l'accord, ou à l'activation
 * de la réservation instantanée. Ces deux acceptations horodatées tiennent lieu de signature.
 */
@Injectable()
export class TermsAcceptanceContracts extends BookingContracts {
  onConfirmed(): Promise<void> {
    return Promise.resolve();
  }

  onAmended(): Promise<void> {
    return Promise.resolve();
  }

  isSignedByBothParties(booking: Booking): Promise<boolean> {
    return Promise.resolve(!!booking.renterTermsAcceptedAt && !!booking.acceptedAt);
  }
}
