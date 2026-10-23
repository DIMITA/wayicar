import { RegisteredAccount } from './accounts';
import { confirmedBooking, handover, inHours } from './bookings';
import { TestContext } from './test-app';
import { asUser } from './vehicles';

export interface Parties {
  renter: RegisteredAccount;
  owner: RegisteredAccount;
  admin: RegisteredAccount;
}

/**
 * Location de 3 jours, démarrée puis restituée : les deux parties sont invitées à noter. Une
 * location plus lointaine avance l'horloge jusqu'à l'ouverture de son état des lieux de départ.
 */
export async function returnedBooking(
  ctx: TestContext,
  parties: Parties,
  vehicleId: string,
  startInHours = 2,
): Promise<string> {
  const { id } = (await confirmedBooking(ctx, parties, {
    vehicleId,
    startAt: inHours(ctx, startInHours),
    endAt: inHours(ctx, startInHours + 72),
  })) as { id: string };
  if (startInHours > 2) ctx.clock.advanceHours(startInHours - 2);
  await handover(ctx, 'check-in', parties, id, { mileageKm: 48_210, fuelLevelPercent: 100 });
  await handover(ctx, 'check-out', parties, id, { mileageKm: 48_400, fuelLevelPercent: 100 });
  return id;
}

export const RENTER_REVIEW = {
  rating: 5,
  criteria: { COMMUNICATION: 5, VEHICLE_CONDITION: 5, LISTING_ACCURACY: 4 },
  comment: 'Véhicule propre et conforme, propriétaire très arrangeant pour la remise.',
};

export const OWNER_REVIEW = {
  rating: 4,
  criteria: { PUNCTUALITY: 4, CONDITIONS_RESPECT: 5 },
  comment: 'Conducteur ponctuel, véhicule rendu dans l’état du départ.',
};

export const reviewsOf = (ctx: TestContext, account: RegisteredAccount, bookingId: string) =>
  ctx.http().get(`/bookings/${bookingId}/reviews`).set(asUser(account));

export const submitReview = (
  ctx: TestContext,
  account: RegisteredAccount,
  bookingId: string,
  body: Record<string, unknown>,
) => ctx.http().post(`/bookings/${bookingId}/reviews/mine/submit`).set(asUser(account)).send(body);

/** Les deux avis envoyés : publication simultanée (WF-27). Renvoie l'avis du locataire. */
export async function publishedReviews(
  ctx: TestContext,
  parties: Parties,
  bookingId: string,
  renterReview: Record<string, unknown> = RENTER_REVIEW,
): Promise<{ renterReviewId: string; ownerReviewId: string }> {
  await submitReview(ctx, parties.renter, bookingId, renterReview).expect(200);
  const { body } = await submitReview(ctx, parties.owner, bookingId, OWNER_REVIEW).expect(200);
  return {
    renterReviewId: (body.theirs as { id: string }).id,
    ownerReviewId: body.mine.id as string,
  };
}
