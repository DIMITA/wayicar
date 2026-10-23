import { RegisteredAccount } from './support/accounts';
import { bookableVehicle, readyRenter } from './support/bookings';
import { staff } from './support/kyc';
import { lastNotificationOf } from './support/notifications';
import {
  publishedReviews,
  RENTER_REVIEW,
  returnedBooking,
  reviewsOf,
  submitReview,
} from './support/reviews';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, verifiedOwner } from './support/vehicles';

describe('MFC-10C / 10D / 10E Modération, signalements, historique', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let support: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let vehicleId: string;
  let bookingId: string;
  let reviewId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.scheduler.clear();
    ctx.clock.reset();
    admin = await staff(ctx, 'ADMIN');
    support = await staff(ctx, 'SUPPORT');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin);
    bookingId = await returnedBooking(ctx, { renter, owner, admin }, vehicleId);
    ({ renterReviewId: reviewId } = await publishedReviews(
      ctx,
      { renter, owner, admin },
      bookingId,
    ));
  });
  afterAll(() => ctx.app.close());

  const report = (account: RegisteredAccount, body: Record<string, unknown> = {}) =>
    ctx
      .http()
      .post(`/reviews/${reviewId}/reports`)
      .set(asUser(account))
      .send({
        target: 'REVIEW',
        reason: 'FAKE_REVIEW',
        details: 'Cette location n’a pas eu lieu ainsi.',
        ...body,
      });

  const cases = async () =>
    (await ctx.http().get('/admin/review-cases').set(asUser(support)).expect(200)).body as {
      items: { id: string; reports: number; status: string; source: string }[];
    };

  const decide = (account: RegisteredAccount, caseId: string, body: Record<string, unknown>) =>
    ctx.http().post(`/admin/review-cases/${caseId}/decide`).set(asUser(account)).send(body);

  const vehicleReviews = async () =>
    (await ctx.http().get(`/vehicles/${vehicleId}/reviews`).expect(200)).body as {
      reputation: { count: number };
      items: unknown[];
    };

  describe('signalement (MFC-10D §5)', () => {
    it('un dossier par contenu, qui regroupe les signalements ; le contenu reste visible', async () => {
      const { body } = await report(owner).expect(201);
      expect(body.reference).toMatch(/^SIG-[A-Z2-9]{6}$/);
      const visitor = await readyRenter(ctx, admin);
      await report(visitor, { reason: 'SPAM' }).expect(201);
      const { items } = await cases();
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({ reports: 2, status: 'OPEN', source: 'USER' });
      expect((await vehicleReviews()).items).toHaveLength(1);
      await lastNotificationOf(ctx, renter.id, 'REVIEW_REPORTED');
    });

    it('ni doublon, ni signalement de son propre contenu, ni motif réservé au système', async () => {
      await report(owner).expect(201);
      expect((await report(owner).expect(409)).body.code).toBe('REPORT_DUPLICATE');
      expect((await report(renter).expect(403)).body.code).toBe('REPORT_OWN_CONTENT');
      await report(owner, { reason: 'ANOMALY' }).expect(400);
      await report(owner, { target: 'RESPONSE' }).expect(404);
    });
  });

  describe('décision et recours (MFC-10C §5, MFC-10D §6)', () => {
    it('masquage par le support : retiré de l’affichage et de la note, parties prévenues', async () => {
      await report(owner).expect(201);
      const [item] = (await cases()).items;
      await decide(support, item.id, { decision: 'HIDE', reason: 'Non' }).expect(400);
      const { body: forbidden } = await decide(support, item.id, {
        decision: 'DELETE',
        reason: 'Faux avis avéré',
      }).expect(403);
      expect(forbidden.code).toBe('MODERATION_FORBIDDEN');
      const { body } = await decide(support, item.id, {
        decision: 'HIDE',
        reason: 'Avis sans lien avec la location',
      }).expect(200);
      expect(body).toMatchObject({ status: 'RESOLVED', decision: 'HIDE' });
      expect(body.appealDeadline).toBeTruthy();
      const listed = await vehicleReviews();
      expect(listed).toMatchObject({ items: [], reputation: { count: 0 } });
      await lastNotificationOf(ctx, renter.id, 'REVIEW_MODERATED');
      await lastNotificationOf(ctx, owner.id, 'REVIEW_MODERATED');
      const { body: own } = await reviewsOf(ctx, renter, bookingId).expect(200);
      expect(own.mine.status).toBe('HIDDEN');
    });

    it('recours de l’auteur, tranché par un autre administrateur, une seule fois', async () => {
      await report(owner).expect(201);
      const [item] = (await cases()).items;
      await decide(admin, item.id, {
        decision: 'HIDE',
        reason: 'Avis sans lien avec la location',
      }).expect(200);
      const contest = (account: RegisteredAccount) =>
        ctx
          .http()
          .post(`/review-cases/${item.id}/contest`)
          .set(asUser(account))
          .send({ message: 'Mon avis décrit fidèlement la location.' });
      const outsider = await readyRenter(ctx, admin);
      expect((await contest(outsider).expect(403)).body.code).toBe('REVIEW_CASE_FORBIDDEN');
      await contest(renter).expect(200);
      const { body: mine } = await ctx
        .http()
        .get('/me/review-cases')
        .set(asUser(renter))
        .expect(200);
      expect(mine[0]).toMatchObject({ status: 'CONTESTED' });

      expect(
        (
          await decide(support, item.id, { decision: 'RESTORE', reason: 'Recours fondé' }).expect(
            403,
          )
        ).body.code,
      ).toBe('CASE_APPEAL_ADMIN_ONLY');
      expect(
        (await decide(admin, item.id, { decision: 'RESTORE', reason: 'Recours fondé' }).expect(409))
          .body.code,
      ).toBe('CASE_APPEAL_SAME_MODERATOR');
      const otherAdmin = await staff(ctx, 'ADMIN');
      const { body } = await decide(otherAdmin, item.id, {
        decision: 'RESTORE',
        reason: 'Recours fondé : la location a bien eu lieu.',
      }).expect(200);
      expect(body.status).toBe('CLOSED');
      expect((await vehicleReviews()).reputation.count).toBe(1);
      await lastNotificationOf(ctx, renter.id, 'REVIEW_APPEAL_DECIDED');
      expect((await contest(renter).expect(409)).body.code).toBe('CASE_NOT_CONTESTABLE');
    });

    it('le recours se ferme à la fin du délai, le balayage clôt le dossier', async () => {
      await report(owner).expect(201);
      const [item] = (await cases()).items;
      await decide(support, item.id, {
        decision: 'KEEP',
        reason: 'Critique légitime de la location',
      }).expect(200);
      ctx.clock.advanceHours(7 * 24);
      const { body } = await ctx
        .http()
        .post(`/review-cases/${item.id}/contest`)
        .set(asUser(owner))
        .send({ message: 'Je maintiens que cet avis est faux.' })
        .expect(409);
      expect(body.code).toBe('CASE_APPEAL_CLOSED');
      const { body: sweep } = await ctx
        .http()
        .post('/admin/bookings/maintenance/sweep')
        .set(asUser(admin))
        .expect(200);
      expect(sweep.reviews.closedCases).toBe(1);
    });

    it('demande de complément puis réponse de la personne concernée', async () => {
      await report(owner).expect(201);
      const [item] = (await cases()).items;
      await ctx
        .http()
        .post(`/admin/review-cases/${item.id}/assign`)
        .set(asUser(support))
        .expect(200);
      await ctx
        .http()
        .post(`/admin/review-cases/${item.id}/request-info`)
        .set(asUser(support))
        .send({ to: 'REPORTERS', message: 'Envoyez-nous la preuve de la remise du véhicule.' })
        .expect(200);
      await lastNotificationOf(ctx, owner.id, 'REVIEW_INFO_REQUESTED');
      await ctx
        .http()
        .post(`/review-cases/${item.id}/info`)
        .set(asUser(owner))
        .send({ message: 'Voir l’état des lieux de départ signé.' })
        .expect(200);
      const { body } = await ctx
        .http()
        .get(`/admin/review-cases/${item.id}`)
        .set(asUser(support))
        .expect(200);
      expect(body.case.status).toBe('IN_REVIEW');
      expect(body.history.map((event: { type: string }) => event.type)).toEqual([
        'REPORTED',
        'CASE_ASSIGNED',
        'INFO_REQUESTED',
        'INFO_PROVIDED',
      ]);
    });
  });

  describe('sanctions progressives (MFC-10D §3)', () => {
    it('avertissement, puis interdiction de publier, levée par l’administration', async () => {
      await report(owner).expect(201);
      const [first] = (await cases()).items;
      await decide(admin, first.id, {
        decision: 'HIDE',
        reason: 'Faux avis',
        sanction: true,
      }).expect(200);
      await lastNotificationOf(ctx, renter.id, 'REVIEW_SANCTIONED');

      const second = await returnedBooking(ctx, { renter, owner, admin }, vehicleId, 80);
      const { renterReviewId } = await publishedReviews(ctx, { renter, owner, admin }, second);
      await ctx
        .http()
        .post(`/reviews/${renterReviewId}/reports`)
        .set(asUser(owner))
        .send({ target: 'REVIEW', reason: 'OFFENSIVE' })
        .expect(201);
      const open = (await cases()).items.find((item) => item.status === 'OPEN')!;
      await decide(admin, open.id, {
        decision: 'HIDE',
        reason: 'Propos blessants',
        sanction: true,
      }).expect(200);
      const { body: sanctions } = await ctx
        .http()
        .get(`/admin/users/${renter.id}/review-sanctions`)
        .set(asUser(support))
        .expect(200);
      expect(sanctions.map((item: { type: string }) => item.type)).toEqual([
        'WARNING',
        'REVIEW_BAN',
      ]);

      const third = await returnedBooking(ctx, { renter, owner, admin }, vehicleId, 160);
      const { body: banned } = await submitReview(ctx, renter, third, RENTER_REVIEW).expect(403);
      expect(banned.code).toBe('REVIEW_BANNED');
      const ban = sanctions[1] as { id: string };
      await ctx
        .http()
        .post(`/admin/review-sanctions/${ban.id}/lift`)
        .set(asUser(support))
        .send({ message: 'Erreur de modération' })
        .expect(403);
      await ctx
        .http()
        .post(`/admin/review-sanctions/${ban.id}/lift`)
        .set(asUser(admin))
        .send({ message: 'Échange avec le conducteur, avertissement suffisant.' })
        .expect(200);
      await submitReview(ctx, renter, third, RENTER_REVIEW).expect(200);
    });
  });

  describe('anomalies (MFC-10B §6)', () => {
    it('une note contredite par les critères ouvre un dossier automatique', async () => {
      const second = await returnedBooking(ctx, { renter, owner, admin }, vehicleId, 80);
      await publishedReviews(ctx, { renter, owner, admin }, second, {
        rating: 1,
        criteria: { COMMUNICATION: 5, VEHICLE_CONDITION: 5, PUNCTUALITY: 5 },
        comment: 'Une note sévère sans raison apparente pour cette location.',
      });
      const auto = (await cases()).items.find((item) => item.source === 'AUTO');
      expect(auto).toMatchObject({ status: 'OPEN' });
      const { body } = await ctx
        .http()
        .post(`/admin/reputations/owner/${owner.id}/recompute`)
        .set(asUser(support))
        .expect(200);
      expect(body.count).toBe(2);
      await ctx
        .http()
        .post(`/admin/reputations/owner/${owner.id}/recompute`)
        .set(asUser(renter))
        .expect(403);
    });
  });

  describe('historique, statistiques et export (MFC-10E)', () => {
    it('mes avis, ma réputation et son évolution', async () => {
      const { body } = await ctx.http().get('/me/reviews').set(asUser(owner)).expect(200);
      expect(body.given).toHaveLength(1);
      expect(body.received[0]).toMatchObject({ rating: 5, canRespond: true });
      expect(body.reputation.owner).toMatchObject({ count: 1, average: 5 });
      expect(body.history.owner.length).toBeGreaterThanOrEqual(1);
      expect(body.stats).toEqual({ rentals: 1, cancellations: 0 });
    });

    it('statistiques et export tracé, réservés au support', async () => {
      const { body } = await ctx
        .http()
        .get('/admin/reviews/stats')
        .set(asUser(support))
        .expect(200);
      expect(body).toMatchObject({ invited: 2, submitted: 2, published: 2, depositRate: 1 });
      expect(body.distribution).toEqual({ 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 });
      const { text } = await ctx
        .http()
        .get('/admin/reviews/export')
        .set(asUser(support))
        .expect(200);
      expect(text.split('\n')[0]).toBe(
        'reference;auteur;role;personne_notee;note;statut;publie_le;reponse;commentaire',
      );
      expect(text).toContain('Awa K.');
      const [exported] = await ctx.dataSource.query<{ type: string }[]>(
        `SELECT type FROM review_events WHERE type = 'EXPORTED'`,
      );
      expect(exported).toBeTruthy();
      await ctx.http().get('/admin/reviews/stats').set(asUser(renter)).expect(403);
    });

    it('journal infalsifiable', async () => {
      await expect(
        ctx.dataSource.query(`UPDATE review_events SET type = 'EDITED'`),
      ).rejects.toThrow(/ajout seul/);
    });
  });
});
