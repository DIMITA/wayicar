import {
  BookingDisputes,
  OpenedDispute,
} from '../src/modules/bookings/ports/booking-disputes.port';
import { BookingJob } from '../src/modules/bookings/ports/booking-scheduler';
import { RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  getBooking,
  handover,
  inHours,
  readyRenter,
  runJob,
  subjectsOf,
} from './support/bookings';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, verifiedOwner } from './support/vehicles';

describe('MFC-05H Litiges (côté réservation ; dossier complet : MFC-11)', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let vehicleId: string;
  const disputes: { bookingId: string; reason: string; description: string | null }[] = [];

  beforeAll(async () => {
    const port: BookingDisputes = {
      opened: (dispute: OpenedDispute) => {
        disputes.push({
          bookingId: dispute.booking.id,
          reason: dispute.reason,
          description: dispute.description,
        });
        return Promise.resolve();
      },
    };
    ctx = await createTestApp((builder) =>
      builder.overrideProvider(BookingDisputes).useValue(port),
    );
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.scheduler.clear();
    ctx.clock.reset();
    disputes.length = 0;
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin, { depositAmount: 100_000 });
  });
  afterAll(() => ctx.app.close());

  const parties = () => ({ renter, owner });
  const readings = { mileageKm: 85_000, fuelLevelPercent: 75 };
  const completed = async (damage = false) => {
    const { id } = (await confirmedBooking(
      ctx,
      { renter, owner, admin },
      {
        vehicleId,
        startAt: inHours(ctx, 2),
        endAt: inHours(ctx, 50),
      },
    )) as { id: string };
    await handover(ctx, 'check-in', parties(), id, readings);
    await act(ctx, owner, id, 'check-out', {
      mileageKm: 85_400,
      fuelLevelPercent: 50,
      damageReported: damage,
      notes: damage ? 'Pare-choc arrière enfoncé' : undefined,
    }).expect(200);
    const { body } = await act(ctx, renter, id, 'check-out', {
      mileageKm: 85_400,
      fuelLevelPercent: 50,
    }).expect(200);
    return body as { id: string; status: string };
  };

  describe('critère : chaque litige est lié à une réservation', () => {
    it('un dommage déclaré au check-out ouvre le litige et gèle la caution (RG-PAY-05)', async () => {
      const booking = await completed(true);
      expect(booking.status).toBe('DISPUTED');
      expect(disputes).toEqual([
        { bookingId: booking.id, reason: 'DAMAGE', description: 'Pare-choc arrière enfoncé' },
      ]);
      expect(ctx.scheduler.find(BookingJob.DepositRelease, booking.id)).toBeUndefined();
      ctx.clock.advanceHours(72);
      await runJob(ctx, BookingJob.DepositRelease, booking.id);
      expect((await getBooking(ctx, renter, booking.id)).body.deposit.status).toBe('HELD');
      expect(subjectsOf(ctx, renter)).toContain('Litige ouvert');
    });

    it('une partie ouvre un litige dans le délai de contestation', async () => {
      const booking = await completed();
      const { body: listed } = await ctx.http().get('/me/bookings').set(asUser(renter)).expect(200);
      const { body: detail } = await getBooking(ctx, renter, booking.id).expect(200);
      expect(listed.items[0]).toMatchObject({
        id: booking.id,
        disputeWindowEndsAt: new Date(
          new Date(detail.checkedOutAt as string).getTime() + 48 * 3_600_000,
        ).toISOString(),
      });
      const { body } = await act(ctx, renter, booking.id, 'disputes', {
        reason: 'PAYMENT',
        description: 'Kilomètres facturés en trop.',
      }).expect(200);
      expect(body).toMatchObject({ status: 'DISPUTED', dispute: { reason: 'PAYMENT' } });
      expect(ctx.scheduler.find(BookingJob.DepositRelease, booking.id)).toBeUndefined();
      expect(subjectsOf(ctx, owner)).toContain('Litige ouvert');
    });

    it('refuse un litige après le délai de contestation', async () => {
      const booking = await completed();
      ctx.clock.advanceHours(49);
      const late = await act(ctx, owner, booking.id, 'disputes', {
        reason: 'DAMAGE',
        description: 'Rayure découverte.',
      }).expect(409);
      expect(late.body.code).toBe('DISPUTE_WINDOW_CLOSED');
    });

    it('un litige ouvert empêche de désactiver le compte (RM-PROF-006)', async () => {
      await completed(true);
      const { body } = await ctx
        .http()
        .post('/me/deactivate')
        .set(asUser(owner))
        .send({ password: owner.password })
        .expect(409);
      expect(body.code).toBe('ACTIVE_RESERVATION');
    });
  });

  describe('critère : les décisions sont historisées et notifiées', () => {
    it('l’administration retient une partie de la caution', async () => {
      const booking = await completed(true);
      const { body } = await ctx
        .http()
        .post(`/admin/bookings/${booking.id}/dispute/resolve`)
        .set(asUser(admin))
        .send({ retainedDepositAmount: 30_000, comment: 'Devis carrossier : 30 000 FCFA.' })
        .expect(200);
      expect(body).toMatchObject({
        status: 'COMPLETED',
        deposit: { amount: 100_000, status: 'SETTLEMENT_REQUESTED', retainedAmount: 30_000 },
      });
      const settlement = body.payments.items.find(
        (item: { kind: string }) => item.kind === 'DEPOSIT_SETTLEMENT',
      );
      expect(settlement).toMatchObject({ amount: 70_000, purpose: 'DISPUTE_DECISION' });
      expect(subjectsOf(ctx, renter)).toContain('Litige résolu');
    });

    it('refuse une retenue supérieure à la caution', async () => {
      const booking = await completed(true);
      const { body } = await ctx
        .http()
        .post(`/admin/bookings/${booking.id}/dispute/resolve`)
        .set(asUser(admin))
        .send({ retainedDepositAmount: 150_000 })
        .expect(422);
      expect(body.code).toBe('DEPOSIT_RETENTION_INVALID');
    });

    it('le support rend aussi la décision (MFC-05H §9) ; un locataire, non', async () => {
      const booking = await completed(true);
      await ctx
        .http()
        .post(`/admin/bookings/${booking.id}/dispute/resolve`)
        .set(asUser(renter))
        .send({ retainedDepositAmount: 0 })
        .expect(403);
      const support = await staff(ctx, 'SUPPORT');
      const { body } = await ctx
        .http()
        .post(`/admin/bookings/${booking.id}/dispute/resolve`)
        .set(asUser(support))
        .send({ retainedDepositAmount: 0 })
        .expect(200);
      expect(body.deposit).toMatchObject({ status: 'SETTLEMENT_REQUESTED', retainedAmount: 0 });
    });
  });
});
