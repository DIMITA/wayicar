import { RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  eventTypes,
  getBooking,
  handover,
  hoursAfter,
  inHours,
  readyRenter,
  requestBooking,
  simulate,
  subjectsOf,
  MOBILE_MONEY,
} from './support/bookings';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

describe('MFC-05C Modification et prolongation', () => {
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
    vehicleId = await bookableVehicle(ctx, owner, admin, { depositAmount: 50_000 });
  });
  afterAll(() => ctx.app.close());

  const parties = () => ({ renter, owner, admin });
  const confirmed = (startHours = 72, endHours = 120) =>
    confirmedBooking(ctx, parties(), {
      vehicleId,
      startAt: inHours(ctx, startHours),
      endAt: inHours(ctx, endHours),
    }) as Promise<{ id: string; startAt: string; endAt: string }>;
  const change = (account: RegisteredAccount, id: string, body: Record<string, unknown>) =>
    act(ctx, account, id, 'changes', body);

  describe('prolongation acceptée puis payée (WF-20)', () => {
    it('recalcule le prix, attend l’accord et le complément, puis met à jour la réservation', async () => {
      const booking = await confirmed();
      const endAt = hoursAfter(booking.endAt, 24);
      const { body: requested } = await change(renter, booking.id, {
        endAt,
        message: 'Mon vol est décalé.',
      }).expect(201);
      expect(requested).toMatchObject({
        kind: 'EXTENSION',
        status: 'PENDING_APPROVAL',
        requestedBy: 'RENTER',
        difference: 35_000,
        chargeAmount: 35_000,
        refundAmount: 0,
        price: { subtotal: 105_000, depositAmount: 50_000, totalAmount: 155_000 },
      });
      expect(subjectsOf(ctx, owner)).toContain('Demande de modification');

      const { body: accepted } = await act(
        ctx,
        owner,
        booking.id,
        `changes/${requested.id}/accept`,
      ).expect(200);
      expect(accepted.status).toBe('PENDING_PAYMENT');
      expect(subjectsOf(ctx, renter)).toContain('Paiement complémentaire requis');

      const { body: payment } = await act(
        ctx,
        renter,
        booking.id,
        `changes/${requested.id}/payment`,
        MOBILE_MONEY,
      ).expect(200);
      expect(payment).toMatchObject({ amount: 35_000, changeId: requested.id });
      await simulate(ctx, admin, payment.id, 'success').expect(200);

      const { body } = await getBooking(ctx, renter, booking.id).expect(200);
      expect(body.endAt).toBe(endAt);
      expect(body.price).toMatchObject({ subtotal: 105_000, totalAmount: 155_000 });
      expect(body.payments.paidAmount).toBe(155_000);
      expect(body.changes[0]).toMatchObject({ id: requested.id, status: 'APPLIED' });
      expect(await eventTypes(ctx, renter, booking.id)).toEqual(
        expect.arrayContaining(['CHANGE_REQUESTED', 'CHANGE_ACCEPTED', 'CHANGE_APPLIED']),
      );
      expect(subjectsOf(ctx, owner)).toContain('Réservation mise à jour');
    });

    it('réservation instantanée : la prolongation du locataire est validée d’office', async () => {
      const instant = await bookableVehicle(ctx, owner, admin, {}, { instantBooking: true });
      const booking = (await confirmedBooking(ctx, parties(), {
        vehicleId: instant,
        startAt: inHours(ctx, 72),
        endAt: inHours(ctx, 120),
      })) as { id: string };
      const { body } = await change(renter, booking.id, { endAt: inHours(ctx, 144) }).expect(201);
      expect(body.status).toBe('PENDING_PAYMENT');
      expect(body.responseDeadline).toBeNull();
    });

    it('le propriétaire propose une prolongation, le locataire l’accepte', async () => {
      const booking = await confirmed();
      const { body: proposed } = await change(owner, booking.id, {
        endAt: inHours(ctx, 144),
      }).expect(201);
      expect(proposed.requestedBy).toBe('OWNER');
      await act(ctx, owner, booking.id, `changes/${proposed.id}/accept`).expect(403);
      const { body } = await act(ctx, renter, booking.id, `changes/${proposed.id}/accept`).expect(
        200,
      );
      expect(body.status).toBe('PENDING_PAYMENT');
    });
  });

  describe('modification avant le départ', () => {
    it('une réduction de durée est remboursée selon la politique (MODERATE : 50 % à 72 h)', async () => {
      const booking = await confirmed();
      const { body: requested } = await change(renter, booking.id, {
        endAt: inHours(ctx, 96),
      }).expect(201);
      expect(requested).toMatchObject({
        kind: 'MODIFICATION',
        difference: -35_000,
        chargeAmount: 0,
        refundAmount: 17_500,
      });
      const { body: applied } = await act(
        ctx,
        owner,
        booking.id,
        `changes/${requested.id}/accept`,
      ).expect(200);
      expect(applied.status).toBe('APPLIED');
      const { body } = await getBooking(ctx, renter, booking.id).expect(200);
      expect(body.price).toMatchObject({ subtotal: 35_000, depositAmount: 50_000 });
      expect(body.payments.refundPendingAmount).toBe(17_500);
      expect(subjectsOf(ctx, renter)).toContain('Remboursement en cours');
    });

    it('refuse une modification trop proche du départ, pas une prolongation', async () => {
      const booking = await confirmed();
      ctx.clock.advanceHours(50);
      const { body } = await change(renter, booking.id, { startAt: inHours(ctx, 23) }).expect(409);
      expect(body.code).toBe('CHANGE_TOO_LATE');
      await change(renter, booking.id, { endAt: inHours(ctx, 100) }).expect(201);
    });

    it('le propriétaire ne modifie ni le départ ni les options', async () => {
      const booking = await confirmed();
      const { body } = await change(owner, booking.id, { startAt: inHours(ctx, 80) }).expect(403);
      expect(body.code).toBe('CHANGE_FORBIDDEN_FOR_OWNER');
    });

    it('le refus du propriétaire laisse la réservation inchangée', async () => {
      const booking = await confirmed();
      const { body: requested } = await change(renter, booking.id, {
        endAt: inHours(ctx, 144),
      }).expect(201);
      const { body } = await act(ctx, owner, booking.id, `changes/${requested.id}/refuse`).expect(
        200,
      );
      expect(body.status).toBe('REFUSED');
      expect((await getBooking(ctx, renter, booking.id)).body.endAt).toBe(booking.endAt);
      expect(subjectsOf(ctx, renter)).toContain('Modification refusée');
    });
  });

  describe('critère : la disponibilité est vérifiée avant toute modification', () => {
    it('refuse une prolongation qui chevauche la réservation suivante', async () => {
      const booking = await confirmed();
      const other = await readyRenter(ctx, admin);
      await requestBooking(ctx, other, {
        vehicleId,
        startAt: inHours(ctx, 120),
        endAt: inHours(ctx, 150),
      }).expect(201);
      const { body } = await change(renter, booking.id, { endAt: inHours(ctx, 144) }).expect(409);
      expect(body).toMatchObject({ code: 'VEHICLE_UNAVAILABLE', details: { reasons: ['BOOKED'] } });
    });

    it('une prolongation en attente réserve la nouvelle période', async () => {
      const booking = await confirmed();
      await change(renter, booking.id, { endAt: inHours(ctx, 144) }).expect(201);
      const other = await readyRenter(ctx, admin);
      const { body } = await requestBooking(ctx, other, {
        vehicleId,
        startAt: inHours(ctx, 125),
        endAt: inHours(ctx, 150),
      }).expect(409);
      expect(body.code).toBe('VEHICLE_UNAVAILABLE');
    });

    it('une seule demande ouverte à la fois', async () => {
      const booking = await confirmed();
      await change(renter, booking.id, { endAt: inHours(ctx, 144) }).expect(201);
      const { body } = await change(renter, booking.id, { endAt: inHours(ctx, 150) }).expect(409);
      expect(body.code).toBe('CHANGE_ALREADY_PENDING');
    });

    it('une demande sans réponse expire et libère la période', async () => {
      const booking = await confirmed();
      const { body: requested } = await change(renter, booking.id, {
        endAt: inHours(ctx, 144),
      }).expect(201);
      ctx.clock.advanceHours(3);
      const { body } = await getBooking(ctx, renter, booking.id).expect(200);
      expect(body.changes[0]).toMatchObject({ id: requested.id, status: 'EXPIRED' });
      expect(body.endAt).toBe(booking.endAt);
      expect(subjectsOf(ctx, renter)).toContain('Modification expirée');
    });

    it('un complément payé après l’échéance est remboursé, la réservation ne change pas', async () => {
      const booking = await confirmed();
      const { body: requested } = await change(renter, booking.id, {
        endAt: inHours(ctx, 144),
      }).expect(201);
      await act(ctx, owner, booking.id, `changes/${requested.id}/accept`).expect(200);
      const { body: payment } = await act(
        ctx,
        renter,
        booking.id,
        `changes/${requested.id}/payment`,
        MOBILE_MONEY,
      ).expect(200);
      ctx.clock.advanceHours(2);
      expect((await getBooking(ctx, renter, booking.id)).body.changes[0].status).toBe('EXPIRED');
      await simulate(ctx, admin, payment.id, 'success').expect(200);
      const { body } = await getBooking(ctx, renter, booking.id).expect(200);
      expect(body.endAt).toBe(booking.endAt);
      const refund = body.payments.items.find((item: { kind: string }) => item.kind === 'REFUND');
      expect(refund).toMatchObject({ amount: 35_000, purpose: 'CHANGE_NOT_APPLIED' });
    });
  });

  describe('retrait d’une demande par son auteur (« une demande se retire et se refait »)', () => {
    const withdraw = (account: RegisteredAccount, id: string, changeId: string) =>
      act(ctx, account, id, `changes/${changeId}/withdraw`);

    it('expose les actions de chaque partie sur la demande', async () => {
      const booking = await confirmed();
      const { body: requested } = await change(renter, booking.id, {
        endAt: inHours(ctx, 144),
      }).expect(201);
      expect(requested.actions).toEqual(['WITHDRAW']);
      const { body: ownerView } = await getBooking(ctx, owner, booking.id).expect(200);
      expect(ownerView.changes[0].actions).toEqual(['ACCEPT', 'REFUSE']);
      const { body: accepted } = await act(
        ctx,
        owner,
        booking.id,
        `changes/${requested.id}/accept`,
      ).expect(200);
      expect(accepted.actions).toEqual([]);
      const { body: renterView } = await getBooking(ctx, renter, booking.id).expect(200);
      expect(renterView.changes[0].actions).toEqual(['PAY', 'WITHDRAW']);
    });

    it('retirée, elle libère la période qu’elle tenait et prévient l’autre partie', async () => {
      const booking = await confirmed();
      const { body: requested } = await change(renter, booking.id, {
        endAt: inHours(ctx, 144),
      }).expect(201);
      await withdraw(owner, booking.id, requested.id).expect(403);
      const { body: withdrawn } = await withdraw(renter, booking.id, requested.id).expect(200);
      expect(withdrawn).toMatchObject({ id: requested.id, status: 'CANCELLED', actions: [] });
      expect(subjectsOf(ctx, owner)).toContain('Demande de modification retirée');
      expect(await eventTypes(ctx, renter, booking.id)).toContain('CHANGE_CANCELLED');

      const other = await readyRenter(ctx, admin);
      await requestBooking(ctx, other, {
        vehicleId,
        startAt: inHours(ctx, 125),
        endAt: inHours(ctx, 150),
      }).expect(201);
      const { body } = await withdraw(renter, booking.id, requested.id).expect(404);
      expect(body.code).toBe('CHANGE_NOT_FOUND');
    });

    it('une nouvelle demande peut être faite après le retrait', async () => {
      const booking = await confirmed();
      const { body: first } = await change(renter, booking.id, {
        endAt: inHours(ctx, 144),
      }).expect(201);
      await withdraw(renter, booking.id, first.id).expect(200);
      await change(renter, booking.id, { endAt: inHours(ctx, 150) }).expect(201);
    });

    it('en attente de paiement : le paiement en cours est annulé, un complément payé ensuite est remboursé', async () => {
      const booking = await confirmed();
      const { body: requested } = await change(renter, booking.id, {
        endAt: inHours(ctx, 144),
      }).expect(201);
      await act(ctx, owner, booking.id, `changes/${requested.id}/accept`).expect(200);
      const { body: payment } = await act(
        ctx,
        renter,
        booking.id,
        `changes/${requested.id}/payment`,
        MOBILE_MONEY,
      ).expect(200);
      await withdraw(renter, booking.id, requested.id).expect(200);
      const { body: afterWithdraw } = await getBooking(ctx, renter, booking.id).expect(200);
      expect(
        afterWithdraw.payments.items.find((item: { id: string }) => item.id === payment.id),
      ).toMatchObject({ status: 'CANCELLED' });

      await simulate(ctx, admin, payment.id, 'success').expect(200);
      const { body } = await getBooking(ctx, renter, booking.id).expect(200);
      expect(body.endAt).toBe(booking.endAt);
      const refund = body.payments.items.find((item: { kind: string }) => item.kind === 'REFUND');
      expect(refund).toMatchObject({ amount: 35_000, purpose: 'CHANGE_NOT_APPLIED' });
    });
  });

  describe('modifications autorisées selon le statut (MFC-05C §4)', () => {
    it('une demande pas encore confirmée ne se modifie pas', async () => {
      const { body: pending } = await requestBooking(ctx, renter, {
        vehicleId,
        startAt: inHours(ctx, 72),
        endAt: inHours(ctx, 120),
      }).expect(201);
      const { body } = await change(renter, pending.id, { endAt: inHours(ctx, 144) }).expect(409);
      expect(body.code).toBe('CHANGE_NOT_ALLOWED');
    });

    it('pendant la location : prolongation seulement', async () => {
      const booking = await confirmed(2, 50);
      await handover(ctx, 'check-in', parties(), booking.id, {
        mileageKm: 85_000,
        fuelLevelPercent: 80,
      });
      const { body } = await change(renter, booking.id, {
        options: [],
        startAt: inHours(ctx, 3),
      }).expect(409);
      expect(body.code).toBe('CHANGE_NOT_ALLOWED_DURING_RENTAL');
      const { body: extension } = await change(renter, booking.id, {
        endAt: inHours(ctx, 74),
      }).expect(201);
      expect(extension.kind).toBe('EXTENSION');
    });
  });
});
