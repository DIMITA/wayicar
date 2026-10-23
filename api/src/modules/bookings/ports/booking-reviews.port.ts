import type { Booking } from '../entities/booking.entity';

export interface ReviewSweep {
  published: number;
  reminded: number;
  closedCases: number;
  recomputed: number;
}

/**
 * Port vers les avis (MFC-10) : la restitution invite les deux parties à noter l'autre, et le
 * balayage de la réservation publie les avis arrivés à échéance.
 */
export abstract class BookingReviews {
  abstract opened(booking: Booking): Promise<void>;
  abstract sweep(): Promise<ReviewSweep>;
}
