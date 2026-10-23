import { BookingStatus } from '../../bookings/domain/booking-status';
import { ReviewRuleError } from './review-rule-error';

/** Rôle de l'auteur dans la location : un avis par rôle et par réservation (RG-REV-02). */
export enum ReviewerRole {
  /** Note le propriétaire et le véhicule. */
  Renter = 'RENTER',
  /** Note le conducteur. */
  Owner = 'OWNER',
}

export interface ReviewableBooking {
  status: BookingStatus;
  checkedOutAt: Date | null;
  renterId: string;
  ownerId: string;
}

/** Location clôturée : véhicule restitué, litige éventuel compris (RG-REV-01, D-067). */
const CLOSED = new Set([BookingStatus.Completed, BookingStatus.Disputed]);

const DAY_MS = 86_400_000;

export function reviewerRoleOf(booking: ReviewableBooking, userId: string): ReviewerRole | null {
  if (userId === booking.renterId) return ReviewerRole.Renter;
  if (userId === booking.ownerId) return ReviewerRole.Owner;
  return null;
}

export const subjectOf = (booking: ReviewableBooking, role: ReviewerRole) =>
  role === ReviewerRole.Renter ? booking.ownerId : booking.renterId;

export const reviewDeadline = (checkedOutAt: Date, windowDays: number) =>
  new Date(checkedOutAt.getTime() + windowDays * DAY_MS);

export const isClosed = (booking: ReviewableBooking) =>
  CLOSED.has(booking.status) && booking.checkedOutAt !== null;

export function assertCanReview(facts: {
  booking: ReviewableBooking;
  userId: string;
  now: Date;
  windowDays: number;
}): ReviewerRole {
  const role = reviewerRoleOf(facts.booking, facts.userId);
  if (!role) throw new ReviewRuleError('REVIEW_NOT_PARTY');
  if (!isClosed(facts.booking)) throw new ReviewRuleError('REVIEW_BOOKING_NOT_CLOSED');
  const deadline = reviewDeadline(facts.booking.checkedOutAt!, facts.windowDays);
  if (facts.now >= deadline) {
    throw new ReviewRuleError('REVIEW_WINDOW_CLOSED', { deadline: deadline.toISOString() });
  }
  return role;
}
