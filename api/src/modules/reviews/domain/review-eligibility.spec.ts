import { BookingStatus } from '../../bookings/domain/booking-status';
import {
  assertCanReview,
  reviewDeadline,
  ReviewerRole,
  reviewerRoleOf,
} from './review-eligibility';
import { ruleCode } from './rule-code.spec-helper';

const DAY = 86_400_000;
const checkedOutAt = new Date('2026-10-20T10:00:00Z');
const booking = {
  status: BookingStatus.Completed,
  checkedOutAt,
  renterId: 'renter',
  ownerId: 'owner',
};
const facts = (overrides: Partial<Parameters<typeof assertCanReview>[0]> = {}) => ({
  booking,
  userId: 'renter',
  now: new Date(checkedOutAt.getTime() + DAY),
  windowDays: 14,
  ...overrides,
});

describe('éligibilité à l’avis (RG-REV-01, RG-REV-02)', () => {
  it('le locataire note le propriétaire et le véhicule, le propriétaire note le conducteur', () => {
    expect(reviewerRoleOf(booking, 'renter')).toBe(ReviewerRole.Renter);
    expect(reviewerRoleOf(booking, 'owner')).toBe(ReviewerRole.Owner);
    expect(reviewerRoleOf(booking, 'other')).toBeNull();
  });

  it('le délai de dépôt court à partir de la restitution', () => {
    expect(reviewDeadline(checkedOutAt, 14)).toEqual(new Date(checkedOutAt.getTime() + 14 * DAY));
  });

  it('accepte une location terminée, même en litige, dans le délai', () => {
    expect(assertCanReview(facts())).toBe(ReviewerRole.Renter);
    expect(
      assertCanReview(facts({ booking: { ...booking, status: BookingStatus.Disputed } })),
    ).toBe(ReviewerRole.Renter);
  });

  it('refuse un tiers', () => {
    expect(ruleCode(() => assertCanReview(facts({ userId: 'other' })))).toBe('REVIEW_NOT_PARTY');
  });

  it.each([
    BookingStatus.Confirmed,
    BookingStatus.InProgress,
    BookingStatus.Cancelled,
    BookingStatus.Refused,
  ])('refuse une réservation %s', (status) => {
    expect(
      ruleCode(() =>
        assertCanReview(facts({ booking: { ...booking, status, checkedOutAt: null } })),
      ),
    ).toBe('REVIEW_BOOKING_NOT_CLOSED');
  });

  it('refuse après la fin du délai, au milliseconde près', () => {
    const deadline = reviewDeadline(checkedOutAt, 14);
    expect(ruleCode(() => assertCanReview(facts({ now: deadline })))).toBe('REVIEW_WINDOW_CLOSED');
    expect(
      ruleCode(() => assertCanReview(facts({ now: new Date(deadline.getTime() - 1) }))),
    ).toBeNull();
  });
});
