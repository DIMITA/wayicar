import { BookingJob } from '../src/modules/bookings/ports/booking-scheduler';
import { RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  eventTypes,
  getBooking,
  handover,
  inHours,
  readyRenter,
  requestBooking,
  runJob,
  subjectsOf,
} from './support/bookings';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, verifiedOwner } from './support/vehicles';

describe('MFC-05E Check-in / Check-out', () => {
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
      includedKmPerDay: 200,
      extraKmPrice: 100,
    });
  });
  afterAll(() => ctx.app.close());

  const parties = () => ({ renter, owner });
  /** Départ dans 2 h : le check-in est ouvert. */
  const confirmed = (startHours = 2) =>
    confirmedBooking(
      ctx,
      { renter, owner, admin },
      {
        vehicleId,
        startAt: inHours(ctx, startHours),
        endAt: inHours(ctx, startHours + 48),
      },
    ) as Promise<{ id: string }>;
  const readings = { mileageKm: 85_000, fuelLevelPercent: 75 };

  describe('check-in (WF-17, WF-18)', () => {
    it('une partie saisit, l’autre valide : la location démarre', async () => {
      const { id } = await confirmed();
      const { body: proposed } = await act(ctx, owner, id, 'check-in', {
        ...readings,
        notes: 'Rayure sur l’aile avant droite',
      }).expect(200);
      expect(proposed.status).toBe('CONFIRMED');
      expect(proposed.checkIn).toMatchObject({
        ...readings,
        proposedBy: 'OWNER',
        confirmedBy: ['OWNER'],
      });
      expect(subjectsOf(ctx, renter)).toContain('Check-in à valider');

      const { body } = await act(ctx, renter, id, 'check-in', readings).expect(200);
      expect(body.status).toBe('IN_PROGRESS');
      expect(body.checkedInAt).not.toBeNull();
      expect(body.checkIn.notes).toEqual({ OWNER: 'Rayure sur l’aile avant droite' });
      expect(body.actions).toEqual(['CHECK_OUT', 'REQUEST_CHANGE']);
      expect(subjectsOf(ctx, owner)).toContain('Location démarrée');
      expect(ctx.scheduler.find(BookingJob.CheckInReminder, id)).toBeUndefined();
    });

    it('des relevés différents deviennent la nouvelle proposition', async () => {
      const { id } = await confirmed();
      await act(ctx, owner, id, 'check-in', readings).expect(200);
      const { body } = await act(ctx, renter, id, 'check-in', {
        ...readings,
        fuelLevelPercent: 50,
      }).expect(200);
      expect(body.status).toBe('CONFIRMED');
      expect(body.checkIn).toMatchObject({
        fuelLevelPercent: 50,
        proposedBy: 'RENTER',
        confirmedBy: ['RENTER'],
      });
      const { body: started } = await act(ctx, owner, id, 'check-in', {
        ...readings,
        fuelLevelPercent: 50,
      }).expect(200);
      expect(started.status).toBe('IN_PROGRESS');
    });

    it('expose les pré-requis du check-in, puis ceux du check-out', async () => {
      const { id: early } = await confirmed(72);
      const { body: before } = await getBooking(ctx, renter, early).expect(200);
      expect(before.checkInRequirements).toEqual([
        {
          code: 'CHECK_IN_WINDOW_OPEN',
          met: false,
          availableAt: new Date(new Date(before.startAt).getTime() - 12 * 3_600_000).toISOString(),
          message: 'Le check-in ouvre 12 h avant le départ.',
        },
        expect.objectContaining({ code: 'CONTRACT_SIGNED', met: true }),
        expect.objectContaining({ code: 'INSPECTION_COMPLETE', met: true }),
      ]);
      expect(before.checkOutRequirements).toBeNull();

      const unsigned = (await confirmedBooking(
        ctx,
        { renter, owner, admin },
        { vehicleId, startAt: inHours(ctx, 2), endAt: inHours(ctx, 50) },
        { signContract: false },
      )) as { id: string; checkInRequirements: { code: string; met: boolean }[] };
      expect(unsigned.checkInRequirements.filter((r) => !r.met).map((r) => r.code)).toEqual([
        'CONTRACT_SIGNED',
      ]);

      const started = await handover(ctx, 'check-in', parties(), unsigned.id, readings);
      expect(started.checkInRequirements).toBeNull();
      expect(started.checkOutRequirements).toEqual([
        expect.objectContaining({ code: 'INSPECTION_COMPLETE', met: true }),
      ]);
    });

    it('refuse un check-in trop tôt, avant le jour du départ', async () => {
      const { id } = await confirmed(72);
      const { body } = await act(ctx, owner, id, 'check-in', readings).expect(409);
      expect(body.code).toBe('CHECK_IN_NOT_OPEN');
    });

    it('refuse un check-in avant paiement', async () => {
      const { body: created } = await requestBooking(ctx, renter, {
        vehicleId,
        startAt: inHours(ctx, 2),
        endAt: inHours(ctx, 50),
      }).expect(201);
      const { body } = await act(ctx, owner, created.id, 'check-in', readings).expect(409);
      expect(body.code).toBe('BOOKING_TRANSITION_FORBIDDEN');
    });

    it('refuse des relevés invalides et un tiers', async () => {
      const { id } = await confirmed();
      await act(ctx, owner, id, 'check-in', { mileageKm: -3, fuelLevelPercent: 50 }).expect(400);
      await act(ctx, owner, id, 'check-in', { mileageKm: 1000, fuelLevelPercent: 120 }).expect(400);
      const stranger = await readyRenter(ctx, admin);
      await act(ctx, stranger, id, 'check-in', readings).expect(404);
    });

    it('rappel de check-in avant le départ', async () => {
      const { id } = await confirmed();
      await runJob(ctx, BookingJob.CheckInReminder, id);
      expect(subjectsOf(ctx, renter)).toContain('Check-in à réaliser');
    });
  });

  describe('check-out (WF-23)', () => {
    const started = async () => {
      const { id } = await confirmed();
      await handover(ctx, 'check-in', parties(), id, readings);
      return id;
    };

    it('clôture la location, calcule les kilomètres en plus, planifie la restitution de caution', async () => {
      const id = await started();
      const back = { mileageKm: 85_500, fuelLevelPercent: 60 };
      const body = await handover(ctx, 'check-out', parties(), id, back);
      expect(body.status).toBe('COMPLETED');
      expect(body.checkedOutAt).not.toBeNull();
      expect(body.actions).toEqual(['OPEN_DISPUTE']);
      const { body: events } = await ctx
        .http()
        .get(`/bookings/${id}/events`)
        .set(asUser(owner))
        .expect(200);
      const complete = (events as { type: string; details: Record<string, unknown> }[]).find(
        (event) => event.type === 'COMPLETE',
      );
      expect(complete?.details).toMatchObject({ drivenKm: 500, extraKm: 100, amount: 10_000 });
      const release = ctx.scheduler.find(BookingJob.DepositRelease, id);
      expect(release!.runAt.getTime() - Date.parse(body.checkedOutAt)).toBe(48 * 3_600_000);
      expect(subjectsOf(ctx, renter)).toContain('Location terminée');
    });

    it('restitue la caution après le délai de contestation (RG-PAY-04, D-001)', async () => {
      const id = await started();
      await handover(ctx, 'check-out', parties(), id, { mileageKm: 85_100, fuelLevelPercent: 70 });
      await runJob(ctx, BookingJob.DepositRelease, id);
      expect((await getBooking(ctx, renter, id)).body.deposit.status).toBe('HELD');
      ctx.clock.advanceHours(49);
      await runJob(ctx, BookingJob.DepositRelease, id);
      await runJob(ctx, BookingJob.DepositRelease, id);
      const { body } = await getBooking(ctx, renter, id).expect(200);
      expect(body.deposit).toEqual({
        amount: 50_000,
        status: 'RELEASE_REQUESTED',
        retainedAmount: 0,
      });
      const settlements = body.payments.items.filter(
        (item: { kind: string }) => item.kind === 'DEPOSIT_SETTLEMENT',
      );
      expect(settlements).toEqual([expect.objectContaining({ amount: 50_000, status: 'PENDING' })]);
      expect(subjectsOf(ctx, renter)).toContain('Caution restituée');
    });

    it('refuse un kilométrage de retour incohérent', async () => {
      const id = await started();
      const { body } = await act(ctx, owner, id, 'check-out', {
        mileageKm: 84_000,
        fuelLevelPercent: 60,
      }).expect(422);
      expect(body.code).toBe('MILEAGE_INCONSISTENT');
    });

    it('signale un retard de restitution', async () => {
      const id = await started();
      await runJob(ctx, BookingJob.LateReturn, id);
      expect(subjectsOf(ctx, renter)).not.toContain('Retard de restitution');
      ctx.clock.advanceHours(51);
      await runJob(ctx, BookingJob.LateReturn, id);
      expect(subjectsOf(ctx, renter)).toContain('Retard de restitution');
      expect(subjectsOf(ctx, owner)).toContain('Retard de restitution');
      expect(await eventTypes(ctx, owner, id)).toContain('LATE_RETURN');
    });

    it('le véhicule loué ne s’archive pas et garde son historique (MFC-03I)', async () => {
      const id = await started();
      await ctx.http().post(`/me/vehicles/${vehicleId}/archive`).set(asUser(owner)).expect(409);
      await handover(ctx, 'check-out', parties(), id, { mileageKm: 85_100, fuelLevelPercent: 70 });
      await ctx.http().post(`/me/vehicles/${vehicleId}/archive`).set(asUser(owner)).expect(200);
      const { body } = await ctx
        .http()
        .delete(`/admin/vehicles/${vehicleId}`)
        .set(asUser(admin))
        .expect(409);
      expect(body.code).toBe('VEHICLE_RETENTION_REQUIRED');
    });
  });
});
