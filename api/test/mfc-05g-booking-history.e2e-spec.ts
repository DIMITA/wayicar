import { RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  eventTypes,
  getBooking,
  inHours,
  readyRenter,
  requestBooking,
} from './support/bookings';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, verifiedOwner } from './support/vehicles';

describe('MFC-05G Historique et suivi des réservations', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let other: RegisteredAccount;
  let vehicleId: string;
  let confirmedId: string;
  let pendingId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.clock.reset();
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    other = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin);
    const confirmed = (await confirmedBooking(
      ctx,
      { renter, owner, admin },
      {
        vehicleId,
        startAt: inHours(ctx, 72),
        endAt: inHours(ctx, 120),
      },
    )) as { id: string };
    confirmedId = confirmed.id;
    const { body } = await requestBooking(ctx, other, {
      vehicleId,
      startAt: inHours(ctx, 200),
      endAt: inHours(ctx, 248),
    }).expect(201);
    pendingId = body.id;
  });
  afterAll(() => ctx.app.close());

  const list = (account: RegisteredAccount, query: Record<string, unknown> = {}) =>
    ctx.http().get('/me/bookings').query(query).set(asUser(account));

  describe('critère : l’utilisateur accède uniquement à ses réservations', () => {
    it('le locataire voit ses réservations, avec le propriétaire en interlocuteur', async () => {
      const { body } = await list(renter).expect(200);
      expect(body).toMatchObject({ total: 1, page: 1, pageSize: 20 });
      expect(body.items[0]).toMatchObject({
        id: confirmedId,
        role: 'RENTER',
        status: 'CONFIRMED',
        counterpart: { id: owner.id, firstName: 'Awa' },
        totalAmount: 70_000,
        ownerPayoutAmount: null,
        paidAmount: 70_000,
        refundedAmount: 0,
        vehicle: {
          id: vehicleId,
          brand: 'Toyota',
          year: expect.any(Number),
          city: 'Cotonou',
          timezone: 'Africa/Porto-Novo',
        },
        days: 2,
        cancelledBy: null,
      });
    });

    it('le propriétaire voit les réservations de ses véhicules, filtre par rôle et statut', async () => {
      const { body } = await list(owner, { role: 'OWNER' }).expect(200);
      expect(body.items.map((item: { id: string }) => item.id)).toEqual([pendingId, confirmedId]);
      expect(body.items[1].ownerPayoutAmount).toBe(52_500);
      const pending = await list(owner, { status: 'PENDING_OWNER' }).expect(200);
      expect(pending.body.items.map((item: { id: string }) => item.id)).toEqual([pendingId]);
      const asRenter = await list(owner, { role: 'RENTER' }).expect(200);
      expect(asRenter.body.total).toBe(0);
    });

    it('recherche par numéro de réservation et par période, avec pagination', async () => {
      const { body: detail } = await getBooking(ctx, owner, confirmedId).expect(200);
      const byReference = await list(owner, { reference: detail.reference.slice(0, 6) }).expect(
        200,
      );
      expect(byReference.body.items.map((item: { id: string }) => item.id)).toContain(confirmedId);
      const byPeriod = await list(owner, { from: inHours(ctx, 190), to: inHours(ctx, 210) }).expect(
        200,
      );
      expect(byPeriod.body.items.map((item: { id: string }) => item.id)).toEqual([pendingId]);
      const paged = await list(owner, { pageSize: 1, page: 2 }).expect(200);
      expect(paged.body).toMatchObject({ total: 2, page: 2, pageSize: 1 });
      expect(paged.body.items).toHaveLength(1);
      await list(owner, { status: 'UNKNOWN' }).expect(400);
    });

    it('chaque élément porte l’échéance en cours et la fin de la fenêtre de litige', async () => {
      const { body } = await list(owner, { role: 'OWNER' }).expect(200);
      const { body: pending } = await getBooking(ctx, owner, pendingId).expect(200);
      expect(body.items[0]).toMatchObject({
        id: pendingId,
        deadlineKind: 'OWNER_RESPONSE',
        deadlineAt: pending.deadlines.response,
        disputeWindowEndsAt: null,
      });
      expect(body.items[1]).toMatchObject({
        id: confirmedId,
        deadlineKind: null,
        deadlineAt: null,
        disputeWindowEndsAt: null,
      });
    });

    it('une réservation d’un tiers répond 404', async () => {
      await getBooking(ctx, other, confirmedId).expect(404);
      await ctx.http().get(`/bookings/${confirmedId}/events`).set(asUser(other)).expect(404);
    });
  });

  describe('critère : chaque événement est horodaté', () => {
    it('frise chronologique dans l’ordre des actions', async () => {
      expect(await eventTypes(ctx, renter, confirmedId)).toEqual([
        'CREATED',
        'ACCEPT',
        'PAYMENT_REQUESTED',
        'PAYMENT_SUCCEEDED',
        'CONFIRM_PAYMENT',
      ]);
      const { body } = await ctx
        .http()
        .get(`/bookings/${confirmedId}/events`)
        .set(asUser(renter))
        .expect(200);
      expect(body[4]).toMatchObject({ fromStatus: 'PENDING_PAYMENT', toStatus: 'CONFIRMED' });
      expect(Date.parse(body[0].occurredAt)).not.toBeNaN();
    });

    it('le journal ne peut être ni modifié ni effacé', async () => {
      await expect(
        ctx.dataSource.query(`UPDATE booking_events SET type = 'X' WHERE "bookingId" = $1`, [
          confirmedId,
        ]),
      ).rejects.toThrow('booking_events est en ajout seul');
    });

    it('le détail regroupe montants, paiements, caution et actions disponibles', async () => {
      const { body } = await getBooking(ctx, renter, confirmedId).expect(200);
      expect(body).toMatchObject({
        payments: {
          paidAmount: 70_000,
          items: [expect.objectContaining({ kind: 'CHARGE', status: 'SUCCEEDED' })],
        },
        actions: ['CANCEL', 'CHECK_IN', 'REQUEST_CHANGE'],
        cancellation: { policy: 'MODERATE' },
      });
    });

    it('donne le fuseau horaire du véhicule pour afficher les heures locales', async () => {
      const { body } = await getBooking(ctx, renter, confirmedId).expect(200);
      expect(body.vehicle.timezone).toBe('Africa/Porto-Novo');
    });
  });

  describe('critère : l’historique peut être exporté', () => {
    it('exporte un CSV de ses seules réservations', async () => {
      const response = await ctx.http().get('/me/bookings/export').set(asUser(owner)).expect(200);
      expect(response.headers['content-type']).toContain('text/csv');
      const lines = response.text.trim().split('\n');
      expect(lines[0]).toBe(
        'reference;statut;role;vehicule;debut;fin;jours;total_locataire;revenu_proprietaire;paye;rembourse;creee_le',
      );
      expect(lines).toHaveLength(3);
      const renterExport = await ctx
        .http()
        .get('/me/bookings/export')
        .set(asUser(renter))
        .expect(200);
      const [, row] = renterExport.text.trim().split('\n');
      expect(row.split(';').slice(1, 4)).toEqual(['CONFIRMED', 'RENTER', 'Toyota Corolla']);
      expect(row.split(';')[8]).toBe('');
    });
  });

  describe('administration (MFC-05G §9)', () => {
    it('l’administration et le support consultent tous les historiques', async () => {
      const support = await staff(ctx, 'SUPPORT');
      const { body } = await ctx
        .http()
        .get('/admin/bookings')
        .query({ userId: other.id })
        .set(asUser(support))
        .expect(200);
      expect(body.items.map((item: { id: string }) => item.id)).toEqual([pendingId]);
      expect(body.items[0].role).toBe('ADMIN');
      const { body: events } = await ctx
        .http()
        .get(`/admin/bookings/${confirmedId}/events`)
        .set(asUser(admin))
        .expect(200);
      expect(events).toHaveLength(5);
      await ctx.http().get('/admin/bookings').set(asUser(renter)).expect(403);
    });

    it('une liste applique les échéances dépassées', async () => {
      ctx.clock.advanceHours(3);
      const { body } = await list(other).expect(200);
      expect(body.items[0].status).toBe('EXPIRED');
    });
  });

  it('le propriétaire accepte depuis la liste : action et statut cohérents', async () => {
    await act(ctx, owner, pendingId, 'accept').expect(200);
    const { body } = await list(other).expect(200);
    expect(body.items[0].status).toBe('PENDING_PAYMENT');
  });
});
