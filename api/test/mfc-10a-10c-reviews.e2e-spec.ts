import { RegisteredAccount } from './support/accounts';
import { bookableVehicle, confirmedBooking, inHours, readyRenter } from './support/bookings';
import { staff } from './support/kyc';
import { lastNotificationOf } from './support/notifications';
import {
  OWNER_REVIEW,
  publishedReviews,
  RENTER_REVIEW,
  returnedBooking,
  reviewsOf,
  submitReview,
} from './support/reviews';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, verifiedOwner } from './support/vehicles';

describe('MFC-10A / 10B / 10C Publication, notation et réponses', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let vehicleId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.scheduler.clear();
    ctx.clock.reset();
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin);
  });
  afterAll(() => ctx.app.close());

  const parties = () => ({ renter, owner, admin });

  describe('éligibilité (RG-REV-01, RG-REV-02)', () => {
    it('pas d’avis avant la restitution du véhicule', async () => {
      const { id } = (await confirmedBooking(ctx, parties(), {
        vehicleId,
        startAt: inHours(ctx, 2),
        endAt: inHours(ctx, 74),
      })) as { id: string };
      const { body } = await reviewsOf(ctx, renter, id).expect(200);
      expect(body).toMatchObject({ role: 'RENTER', canWrite: false, mine: null, theirs: null });
      const { body: refused } = await submitReview(ctx, renter, id, RENTER_REVIEW).expect(409);
      expect(refused.code).toBe('REVIEW_BOOKING_NOT_CLOSED');
    });

    it('la restitution invite les deux parties, un tiers ne peut rien écrire', async () => {
      const id = await returnedBooking(ctx, parties(), vehicleId);
      expect((await lastNotificationOf(ctx, renter.id, 'REVIEW_INVITATION')).body).toContain(
        'avant le',
      );
      await lastNotificationOf(ctx, owner.id, 'REVIEW_INVITATION');
      const { body } = await reviewsOf(ctx, renter, id).expect(200);
      expect(body).toMatchObject({
        role: 'RENTER',
        canWrite: true,
        criteria: [
          'PUNCTUALITY',
          'COMMUNICATION',
          'CLEANLINESS',
          'VEHICLE_CONDITION',
          'LISTING_ACCURACY',
        ],
      });
      const stranger = await readyRenter(ctx, admin);
      await reviewsOf(ctx, stranger, id).expect(404);
      await submitReview(ctx, stranger, id, RENTER_REVIEW).expect(404);
    });

    it('un seul avis par rôle et par réservation', async () => {
      const id = await returnedBooking(ctx, parties(), vehicleId);
      await submitReview(ctx, renter, id, RENTER_REVIEW).expect(200);
      const { body } = await submitReview(ctx, renter, id, RENTER_REVIEW).expect(409);
      expect(body.code).toBe('REVIEW_ALREADY_SUBMITTED');
    });
  });

  describe('contenu (MFC-10A §8, dépassements)', () => {
    let id: string;
    beforeEach(async () => {
      id = await returnedBooking(ctx, parties(), vehicleId);
    });

    it.each([
      [{ ...RENTER_REVIEW, rating: 6 }, 'REVIEW_RATING_INVALID'],
      [{ ...RENTER_REVIEW, rating: 0 }, 'REVIEW_RATING_INVALID'],
      [{ ...RENTER_REVIEW, criteria: { COMMUNICATION: 9 } }, 'REVIEW_CRITERION_INVALID'],
      [{ ...RENTER_REVIEW, criteria: { CONDITIONS_RESPECT: 4 } }, 'REVIEW_CRITERION_UNKNOWN'],
      [{ ...RENTER_REVIEW, comment: 'Bien.' }, 'REVIEW_COMMENT_TOO_SHORT'],
      [{ ...RENTER_REVIEW, comment: 'a'.repeat(1001) }, 'REVIEW_COMMENT_TOO_LONG'],
      [
        { ...RENTER_REVIEW, comment: 'Appelez-le au 97 12 34 56 pour moins cher.' },
        'REVIEW_CONTENT_FORBIDDEN',
      ],
      [
        { ...RENTER_REVIEW, comment: 'Ce propriétaire est un vrai connard, à éviter.' },
        'REVIEW_CONTENT_FORBIDDEN',
      ],
    ])('refuse %j (%s)', async (review, code) => {
      const { body } = await submitReview(ctx, renter, id, review).expect(422);
      expect(body.code).toBe(code);
    });

    it('le brouillon se reprend plus tard et reste privé', async () => {
      await ctx
        .http()
        .put(`/bookings/${id}/reviews/mine`)
        .set(asUser(renter))
        .send({ rating: 4, comment: 'Brouillon' })
        .expect(200);
      const { body } = await reviewsOf(ctx, renter, id).expect(200);
      expect(body.mine).toMatchObject({ status: 'DRAFT', rating: 4, comment: 'Brouillon' });
      const { body: other } = await reviewsOf(ctx, owner, id).expect(200);
      expect(other.theirs).toBeNull();
    });
  });

  describe('double aveugle (MFC-10A §6, WF-27)', () => {
    it('le premier avis reste masqué, le second publie les deux', async () => {
      const id = await returnedBooking(ctx, parties(), vehicleId);
      await submitReview(ctx, renter, id, RENTER_REVIEW).expect(200);
      const { body: waiting } = await reviewsOf(ctx, owner, id).expect(200);
      expect(waiting).toMatchObject({ theirs: null, theirsWaiting: true });
      const { body: mine } = await reviewsOf(ctx, renter, id).expect(200);
      expect(mine.mine.status).toBe('PENDING');

      const { body } = await submitReview(ctx, owner, id, OWNER_REVIEW).expect(200);
      expect(body.mine.status).toBe('PUBLISHED');
      expect(body.theirs).toMatchObject({ status: 'PUBLISHED', rating: 5, authorName: 'Awa K.' });
      await lastNotificationOf(ctx, owner.id, 'REVIEW_PUBLISHED');
      await lastNotificationOf(ctx, renter.id, 'REVIEW_PUBLISHED');
    });

    it('à l’échéance, l’avis envoyé est publié seul et l’autre ne peut plus écrire', async () => {
      const id = await returnedBooking(ctx, parties(), vehicleId);
      await submitReview(ctx, renter, id, RENTER_REVIEW).expect(200);
      ctx.clock.advanceHours(14 * 24);
      const { body: sweep } = await ctx
        .http()
        .post('/admin/bookings/maintenance/sweep')
        .set(asUser(admin))
        .expect(200);
      expect(sweep.reviews.published).toBe(1);
      const { body } = await reviewsOf(ctx, owner, id).expect(200);
      expect(body).toMatchObject({ canWrite: false, theirs: { status: 'PUBLISHED' } });
      const { body: late } = await submitReview(ctx, owner, id, OWNER_REVIEW).expect(409);
      expect(late.code).toBe('REVIEW_WINDOW_CLOSED');
    });

    it('rappel unique avant la fin du délai à qui n’a pas encore noté', async () => {
      await returnedBooking(ctx, parties(), vehicleId);
      ctx.clock.advanceHours(11 * 24 + 1);
      const sweep = () =>
        ctx.http().post('/admin/bookings/maintenance/sweep').set(asUser(admin)).expect(200);
      expect((await sweep()).body.reviews.reminded).toBe(2);
      expect((await sweep()).body.reviews.reminded).toBe(0);
      await lastNotificationOf(ctx, renter.id, 'REVIEW_REMINDER');
    });
  });

  describe('notes et réputation (MFC-10B)', () => {
    it('la note du véhicule et du propriétaire suit les avis publiés, au catalogue aussi', async () => {
      const id = await returnedBooking(ctx, parties(), vehicleId);
      await publishedReviews(ctx, parties(), id);
      const { body: vehicle } = await ctx.http().get(`/vehicles/${vehicleId}/reviews`).expect(200);
      expect(vehicle.reputation).toMatchObject({
        count: 1,
        average: 5,
        distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 1 },
        criteria: { VEHICLE_CONDITION: { average: 5, count: 1 } },
      });
      expect(vehicle.items[0]).toMatchObject({ authorName: 'Awa K.', rating: 5 });
      const { body: profile } = await ctx.http().get(`/users/${owner.id}/reputation`).expect(200);
      expect(profile.owner).toMatchObject({ count: 1, average: 5 });
      expect(profile.owner.badges).toContain('VERIFIED_HOST');
      expect(profile.renter).toMatchObject({ count: 0, average: null });
      const { body: driver } = await ctx.http().get(`/users/${renter.id}/reputation`).expect(200);
      expect(driver.renter).toMatchObject({ count: 1, average: 4 });
      const { body: listed } = await ctx
        .http()
        .get(`/users/${renter.id}/reviews?as=RENTER`)
        .expect(200);
      expect(listed.items[0]).toMatchObject({ rating: 4, comment: OWNER_REVIEW.comment });
      const { body: catalog } = await ctx.http().get(`/vehicles/${vehicleId}`).expect(200);
      expect(catalog.rating).toEqual({ average: 5, count: 1 });
      await lastNotificationOf(ctx, owner.id, 'BADGE_AWARDED');
    });
  });

  describe('modification et réponse (RG-REV-03, MFC-10C)', () => {
    let id: string;
    let renterReviewId: string;
    beforeEach(async () => {
      id = await returnedBooking(ctx, parties(), vehicleId);
      ({ renterReviewId } = await publishedReviews(ctx, parties(), id));
    });

    const edit = (account: RegisteredAccount, body: Record<string, unknown>) =>
      ctx.http().patch(`/reviews/${renterReviewId}`).set(asUser(account)).send(body);

    it('une seule modification, tracée, dans les 48 h', async () => {
      const { body } = await edit(renter, { rating: 4 }).expect(200);
      expect(body.mine).toMatchObject({ rating: 4, edited: true });
      const { body: again } = await edit(renter, { rating: 3 }).expect(409);
      expect(again.code).toBe('REVIEW_EDIT_LIMIT_REACHED');
      await edit(owner, { rating: 1 }).expect(404);
      const { body: detail } = await ctx
        .http()
        .get(`/admin/reviews/${renterReviewId}`)
        .set(asUser(admin))
        .expect(200);
      const edited = detail.history.find((event: { type: string }) => event.type === 'EDITED');
      expect(edited.details.previous).toMatchObject({ rating: 5 });
      const { body: vehicle } = await ctx.http().get(`/vehicles/${vehicleId}/reviews`).expect(200);
      expect(vehicle.reputation.average).toBe(4);
    });

    it('après le délai, la modification est refusée', async () => {
      ctx.clock.advanceHours(48);
      const { body } = await edit(renter, { rating: 4 }).expect(409);
      expect(body.code).toBe('REVIEW_EDIT_WINDOW_CLOSED');
    });

    it('seule la personne notée répond, une fois, et peut corriger dans le délai', async () => {
      const respond = (account: RegisteredAccount, text: string) =>
        ctx.http().post(`/reviews/${renterReviewId}/response`).set(asUser(account)).send({ text });
      const { body: forbidden } = await respond(renter, 'Merci à moi').expect(403);
      expect(forbidden.code).toBe('REVIEW_RESPONSE_FORBIDDEN');
      const { body } = await respond(owner, 'Merci Awa, au plaisir de vous revoir !').expect(200);
      expect(body.theirs.response).toMatchObject({
        text: 'Merci Awa, au plaisir de vous revoir !',
      });
      await lastNotificationOf(ctx, renter.id, 'REVIEW_RESPONDED');
      const { body: twice } = await respond(owner, 'Encore merci').expect(409);
      expect(twice.code).toBe('REVIEW_RESPONSE_EXISTS');
      await ctx
        .http()
        .patch(`/reviews/${renterReviewId}/response`)
        .set(asUser(owner))
        .send({ text: 'Merci Awa !' })
        .expect(200);
      ctx.clock.advanceHours(48);
      const { body: late } = await ctx
        .http()
        .patch(`/reviews/${renterReviewId}/response`)
        .set(asUser(owner))
        .send({ text: 'Trop tard' })
        .expect(409);
      expect(late.code).toBe('REVIEW_RESPONSE_EDIT_CLOSED');
      const { body: listed } = await ctx.http().get(`/vehicles/${vehicleId}/reviews`).expect(200);
      expect(listed.items[0].response.text).toBe('Merci Awa !');
    });
  });
});
