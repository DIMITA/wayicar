import { Injectable, Logger } from '@nestjs/common';
import type { Booking } from '../entities/booking.entity';

export interface OpenedDispute {
  booking: Booking;
  openedById: string | null;
  reason: string;
  description: string | null;
}

/**
 * Port vers le module Litiges (MFC-11) : dossier, preuves, médiation, décision. La réservation
 * porte seulement le statut DISPUTED et gèle la caution (RG-PAY-05) ; MFC-11 rendra sa décision
 * par BookingDisputeService.resolve.
 */
export abstract class BookingDisputes {
  abstract opened(dispute: OpenedDispute): Promise<void>;
}

/** En attendant MFC-11 : le support traite le dossier hors application, l'administration tranche. */
@Injectable()
export class SupportHandledDisputes extends BookingDisputes {
  private readonly logger = new Logger('BookingDisputes');

  opened({ booking, reason }: OpenedDispute): Promise<void> {
    this.logger.warn(
      `Litige ouvert sur ${booking.reference} (${reason}) : à traiter par le support.`,
    );
    return Promise.resolve();
  }
}
