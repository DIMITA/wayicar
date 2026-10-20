import { RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  getBooking,
  handover,
  inHours,
  readyRenter,
  requestBooking,
  simulate,
  subjectsOf,
  MOBILE_MONEY,
} from './support/bookings';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, setPricing, verifiedOwner } from './support/vehicles';

describe('MFC-05D Annulation et remboursement', () => {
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
    vehicleId = await bookableVehicle(ctx, owner, admin, {
      depositAmount: 50_000,
      cancellationPolicy: 'MODERATE',
    });
  });
  afterAll(() => ctx.app.close());

  const parties = () => ({ renter, owner, admin });
  /** Départ dans 72 h : politique MODERATE → 50 % de la location remboursée. */
  const confirmed = () =>
    confirmedBooking(ctx, parties(), {
      vehicleId,
      startAt: inHours(ctx, 72),
      endAt: inHours(ctx, 120),
    }) as Promise<{ id: string }>;
  const cancel = (account: RegisteredAccount, id: string, body: Record<string, unknown>) =>
    act(ctx, account, id, 'cancel', body);

  describe('avant paiement (D-002) : rien à rembourser', () => {
    it('le locataire retire sa demande, le créneau est libéré', async () => {
      const { body: created } = await requestBooking(ctx, renter, {
        vehicleId,
        startAt: inHours(ctx, 72),
        endAt: inHours(ctx, 120),
      }).expect(201);
      const { body } = await cancel(renter, created.id, { reason: 'CHANGE_OF_PLANS' }).expect(200);
      expect(body).toMatchObject({
        status: 'CANCELLED',
        cancellation: { cancelledBy: 'RENTER', reason: 'CHANGE_OF_PLANS' },
        payments: { refundPendingAmount: 0 },
      });
      expect(body.cancellation.outcome.refund.total).toBe(0);
      const other = await readyRenter(ctx, admin);
      await requestBooking(ctx, other, {
        vehicleId,
        startAt: inHours(ctx, 72),
        endAt: inHours(ctx, 120),
      }).expect(201);
    });
  });

  describe('critère : le montant remboursé respecte la politique applicable', () => {
    it('affiche frais et remboursement avant de confirmer (WF-21)', async () => {
      const { id } = await confirmed();
      const { body } = await ctx
        .http()
        .get(`/bookings/${id}/cancellation`)
        .set(asUser(renter))
        .expect(200);
      expect(body).toMatchObject({
        cancellable: true,
        policy: 'MODERATE',
        outcome: {
          refundPercent: 50,
          refund: { rental: 35_000, serviceFee: 0, deposit: 50_000, total: 85_000 },
          retained: { rental: 35_000 },
        },
      });
    });

    it('le locataire annule : remboursement partiel, caution rendue, parties notifiées', async () => {
      const { id } = await confirmed();
      const { body } = await cancel(renter, id, {
        reason: 'CHANGE_OF_PLANS',
        message: 'Voyage reporté.',
      }).expect(200);
      expect(body).toMatchObject({
        status: 'CANCELLED',
        deposit: { status: 'REFUNDED' },
        payments: { paidAmount: 120_000, refundPendingAmount: 85_000 },
      });
      const refund = body.payments.items.find((item: { kind: string }) => item.kind === 'REFUND');
      expect(refund).toMatchObject({
        status: 'PENDING',
        purpose: 'CANCELLATION',
        lines: [
          { kind: 'RENTAL', amount: 35_000 },
          { kind: 'DEPOSIT', amount: 50_000 },
        ],
      });
      expect(subjectsOf(ctx, renter)).toContain('Annulation confirmée');
      expect(subjectsOf(ctx, owner)).toContain('Réservation annulée');
    });

    it('la politique figée à la réservation s’applique, même si le propriétaire la change', async () => {
      const { id } = await confirmed();
      await setPricing(ctx, owner, vehicleId, {
        dailyPrice: 35_000,
        cancellationPolicy: 'STRICT',
      }).expect(200);
      const { body } = await cancel(renter, id, { reason: 'CHANGE_OF_PLANS' }).expect(200);
      expect(body.cancellation.outcome.refundPercent).toBe(50);
    });

    it('trop tard pour la location : seule la caution est rendue', async () => {
      const { id } = await confirmed();
      ctx.clock.advanceHours(60);
      const { body } = await cancel(renter, id, { reason: 'CHANGE_OF_PLANS' }).expect(200);
      expect(body.cancellation.outcome.refund).toEqual({
        rental: 0,
        serviceFee: 0,
        deposit: 50_000,
        total: 50_000,
      });
    });

    it('le propriétaire annule : remboursement intégral du locataire (WF-22)', async () => {
      const { id } = await confirmed();
      const { body } = await cancel(owner, id, { reason: 'VEHICLE_DAMAGED' }).expect(200);
      expect(body.cancellation).toMatchObject({
        cancelledBy: 'OWNER',
        outcome: { refundPercent: 100, refund: { total: 120_000 }, ownerPenaltyAmount: 0 },
      });
      expect(subjectsOf(ctx, renter)).toContain('Réservation annulée');
    });
  });

  describe('annulation administrative (MFC-05D §9)', () => {
    it('force majeure : remboursement intégral, journalisé', async () => {
      const { id } = await confirmed();
      ctx.clock.advanceHours(70);
      const { body } = await ctx
        .http()
        .post(`/admin/bookings/${id}/cancel`)
        .set(asUser(admin))
        .send({ reason: 'FORCE_MAJEURE', forceMajeure: true })
        .expect(200);
      expect(body.cancellation).toMatchObject({
        cancelledBy: 'ADMIN',
        outcome: { refundPercent: 100, refund: { total: 120_000 } },
      });
      const [event] = await ctx.dataSource.query(
        `SELECT metadata FROM security_events WHERE type = 'BOOKING_ADMIN_ACTION'`,
      );
      expect(event.metadata).toMatchObject({ action: 'CANCEL', forceMajeure: true });
    });

    it('dérogation : pourcentage choisi par l’administration', async () => {
      const { id } = await confirmed();
      const { body } = await ctx
        .http()
        .post(`/admin/bookings/${id}/cancel`)
        .set(asUser(admin))
        .send({ reason: 'OTHER', refundPercent: 80 })
        .expect(200);
      expect(body.cancellation.outcome.refund).toMatchObject({ rental: 56_000, deposit: 50_000 });
    });

    it('le support ne force pas une annulation', async () => {
      const { id } = await confirmed();
      const support = await staff(ctx, 'SUPPORT');
      await ctx
        .http()
        .post(`/admin/bookings/${id}/cancel`)
        .set(asUser(support))
        .send({ reason: 'OTHER' })
        .expect(403);
    });
  });

  describe('suivi du remboursement et cas d’erreur', () => {
    it('remboursement effectué : montant remboursé et notification', async () => {
      const { id } = await confirmed();
      const { body } = await cancel(renter, id, { reason: 'CHANGE_OF_PLANS' }).expect(200);
      const refund = body.payments.items.find((item: { kind: string }) => item.kind === 'REFUND');
      await simulate(ctx, admin, refund.id, 'settlement').expect(200);
      const { body: after } = await getBooking(ctx, renter, id).expect(200);
      expect(after.payments).toMatchObject({ refundedAmount: 85_000, refundPendingAmount: 0 });
      expect(subjectsOf(ctx, renter)).toContain('Remboursement effectué');
    });

    it('une location démarrée ne s’annule pas', async () => {
      const { body: created } = await requestBooking(ctx, renter, {
        vehicleId,
        startAt: inHours(ctx, 2),
        endAt: inHours(ctx, 50),
      }).expect(201);
      await act(ctx, owner, created.id, 'accept').expect(200);
      const { body: payment } = await act(ctx, renter, created.id, 'payment', MOBILE_MONEY).expect(
        200,
      );
      await simulate(ctx, admin, payment.id, 'success').expect(200);
      await handover(ctx, 'check-in', { renter, owner }, created.id, {
        mileageKm: 85_000,
        fuelLevelPercent: 80,
      });
      const { body } = await cancel(renter, created.id, { reason: 'CHANGE_OF_PLANS' }).expect(409);
      expect(body.code).toBe('BOOKING_TRANSITION_FORBIDDEN');
    });

    it('motif obligatoire', async () => {
      const { id } = await confirmed();
      await cancel(renter, id, {}).expect(400);
    });
  });
});
