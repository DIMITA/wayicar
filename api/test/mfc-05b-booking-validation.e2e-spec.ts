import { BullBookingScheduler, jobIdOf } from '../src/modules/bookings/bull-booking-scheduler';
import { BookingJob, BookingScheduler } from '../src/modules/bookings/ports/booking-scheduler';
import { RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  eventTypes,
  getBooking,
  inHours,
  payBooking,
  readyRenter,
  requestBooking,
  runJob,
  simulate,
  subjectsOf,
  MOBILE_MONEY,
} from './support/bookings';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, verifiedOwner } from './support/vehicles';

describe('MFC-05B Validation et acceptation de la réservation', () => {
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

  const request = async () => {
    const { body } = await requestBooking(ctx, renter, {
      vehicleId,
      startAt: inHours(ctx, 72),
      endAt: inHours(ctx, 120),
    }).expect(201);
    return body as { id: string; reference: string };
  };

  describe('acceptation par le propriétaire', () => {
    it('passe au paiement avec une échéance, notifie le locataire (D-002)', async () => {
      const { id } = await request();
      const { body } = await act(ctx, owner, id, 'accept', {
        message: 'Rendez-vous à 9 h.',
      }).expect(200);
      expect(body).toMatchObject({ status: 'PENDING_PAYMENT', ownerMessage: 'Rendez-vous à 9 h.' });
      expect(body.acceptedAt).not.toBeNull();
      expect(ctx.scheduler.find(BookingJob.OwnerResponse, id)).toBeUndefined();
      expect(ctx.scheduler.find(BookingJob.PaymentDeadline, id)?.runAt.toISOString()).toBe(
        body.deadlines.payment,
      );
      expect(subjectsOf(ctx, renter)).toContain('Demande acceptée');
      expect(await eventTypes(ctx, owner, id)).toEqual(['CREATED', 'ACCEPT']);
    });

    it('seul le propriétaire décide ; un tiers ne voit pas la demande', async () => {
      const { id } = await request();
      const forbidden = await act(ctx, renter, id, 'accept').expect(403);
      expect(forbidden.body.code).toBe('BOOKING_ACTION_FORBIDDEN');
      const stranger = await readyRenter(ctx, admin);
      await act(ctx, stranger, id, 'accept').expect(404);
      await getBooking(ctx, stranger, id).expect(404);
    });

    it('protège contre une double validation', async () => {
      const { id } = await request();
      await act(ctx, owner, id, 'accept').expect(200);
      const { body } = await act(ctx, owner, id, 'accept').expect(409);
      expect(body.code).toBe('BOOKING_TRANSITION_FORBIDDEN');
    });

    it('refuse d’accepter si le véhicule est devenu indisponible', async () => {
      const { id } = await request();
      await ctx
        .http()
        .post(`/admin/vehicles/${vehicleId}/suspend`)
        .set(asUser(admin))
        .send({ reason: 'CONFIRMED_REPORT', message: 'Signalement en cours d’examen.' })
        .expect(200);
      const { body } = await act(ctx, owner, id, 'accept').expect(409);
      expect(body).toMatchObject({
        code: 'VEHICLE_UNAVAILABLE',
        details: { reasons: ['VEHICLE_SUSPENDED'] },
      });
    });
  });

  describe('refus', () => {
    it('libère immédiatement le créneau et notifie le locataire', async () => {
      const { id } = await request();
      const { body } = await act(ctx, owner, id, 'refuse', {
        reason: 'DATES_NOT_SUITABLE',
        message: 'Le véhicule part en révision.',
      }).expect(200);
      expect(body).toMatchObject({ status: 'REFUSED', refusalReason: 'DATES_NOT_SUITABLE' });
      expect(subjectsOf(ctx, renter)).toContain('Demande refusée');
      const other = await readyRenter(ctx, admin);
      await requestBooking(ctx, other, {
        vehicleId,
        startAt: inHours(ctx, 72),
        endAt: inHours(ctx, 120),
      }).expect(201);
    });
  });

  describe('critère : les demandes expirent automatiquement selon la configuration', () => {
    it('une demande sans réponse expire après 2 h, lue même avant la tâche', async () => {
      const { id } = await request();
      ctx.clock.advanceHours(1.9);
      expect((await getBooking(ctx, renter, id).expect(200)).body.status).toBe('PENDING_OWNER');
      ctx.clock.advanceHours(0.2);
      const { body } = await getBooking(ctx, renter, id).expect(200);
      expect(body.status).toBe('EXPIRED');
      expect(subjectsOf(ctx, renter)).toContain('Demande expirée');
      expect(subjectsOf(ctx, owner)).toContain('Demande expirée');
      const late = await act(ctx, owner, id, 'accept').expect(409);
      expect(late.body.code).toBe('BOOKING_TRANSITION_FORBIDDEN');
    });

    it('la tâche différée expire la demande, une seule fois', async () => {
      const { id } = await request();
      ctx.clock.advanceHours(3);
      await runJob(ctx, BookingJob.OwnerResponse, id);
      await runJob(ctx, BookingJob.OwnerResponse, id);
      const types = await eventTypes(ctx, renter, id);
      expect(types.filter((type) => type === 'EXPIRE')).toHaveLength(1);
      expect(subjectsOf(ctx, renter).filter((s) => s === 'Demande expirée')).toHaveLength(1);
    });

    it('une tâche exécutée trop tôt ne fait rien', async () => {
      const { id } = await request();
      await runJob(ctx, BookingJob.OwnerResponse, id);
      expect((await getBooking(ctx, renter, id).expect(200)).body.status).toBe('PENDING_OWNER');
    });

    it('le balayage rattrape une tâche perdue', async () => {
      const { id } = await request();
      ctx.clock.advanceHours(3);
      const { body } = await ctx
        .http()
        .post('/admin/bookings/maintenance/sweep')
        .set(asUser(admin))
        .expect(200);
      expect(body.expired).toBe(1);
      const { body: booking } = await ctx
        .http()
        .get(`/admin/bookings/${id}`)
        .set(asUser(admin))
        .expect(200);
      expect(booking.status).toBe('EXPIRED');
    });

    it('une acceptation non payée dans le délai expire (WF-11)', async () => {
      const { id } = await request();
      await act(ctx, owner, id, 'accept').expect(200);
      const { body: payment } = await act(ctx, renter, id, 'payment', MOBILE_MONEY).expect(200);
      ctx.clock.advanceHours(1.1);
      await runJob(ctx, BookingJob.PaymentDeadline, id);
      const { body } = await getBooking(ctx, renter, id).expect(200);
      expect(body.status).toBe('EXPIRED');
      expect(body.payments.items).toEqual([
        expect.objectContaining({ id: payment.id, status: 'CANCELLED' }),
      ]);
      expect(subjectsOf(ctx, renter)).toContain('Réservation expirée');
    });
  });

  describe('paiement et confirmation (MFC-05B §5, RG-PAY-01)', () => {
    it('demande le montant détaillé, réutilise la demande en cours', async () => {
      const { id } = await request();
      await act(ctx, owner, id, 'accept').expect(200);
      const { body: first } = await act(ctx, renter, id, 'payment', MOBILE_MONEY).expect(200);
      expect(first).toMatchObject({
        kind: 'CHARGE',
        status: 'PENDING',
        amount: 120_000,
        lines: [
          { kind: 'RENTAL', amount: 70_000 },
          { kind: 'DEPOSIT', amount: 50_000 },
        ],
        providerReference: expect.stringMatching(/^FAKE-CH-/) as string,
      });
      const { body: again } = await act(ctx, renter, id, 'payment', MOBILE_MONEY).expect(200);
      expect(again.id).toBe(first.id);
    });

    it('aucun paiement avant l’accord du propriétaire', async () => {
      const { id } = await request();
      const { body } = await act(ctx, renter, id, 'payment', MOBILE_MONEY).expect(409);
      expect(body.code).toBe('PAYMENT_NOT_EXPECTED');
    });

    it('confirme après le retour vérifié du prestataire, une seule fois', async () => {
      const { id } = await request();
      await act(ctx, owner, id, 'accept').expect(200);
      const { paymentId } = await payBooking(ctx, renter, admin, id);
      const { body } = await getBooking(ctx, renter, id).expect(200);
      expect(body).toMatchObject({
        status: 'CONFIRMED',
        deposit: { amount: 50_000, status: 'HELD' },
        payments: { paidAmount: 120_000, refundedAmount: 0 },
        actions: ['CANCEL', 'CHECK_IN', 'REQUEST_CHANGE'],
      });
      expect(body.vehicle.address).toBe('Rue 12.345, maison bleue');
      expect(body.vehicle.plateNumber).not.toBeNull();
      expect(subjectsOf(ctx, renter)).toContain('Réservation confirmée');
      expect(subjectsOf(ctx, owner)).toContain('Réservation confirmée');
      expect(ctx.scheduler.find(BookingJob.CheckInReminder, id)).toBeDefined();
      expect(ctx.scheduler.find(BookingJob.LateReturn, id)).toBeDefined();
      const { body: twice } = await simulate(ctx, admin, paymentId, 'success').expect(200);
      expect(twice.outcome).toBe('ALREADY_PROCESSED');
      expect(
        (await eventTypes(ctx, renter, id)).filter((t) => t === 'CONFIRM_PAYMENT'),
      ).toHaveLength(1);
    });

    it('un paiement refusé laisse le locataire réessayer dans le délai', async () => {
      const { id } = await request();
      await act(ctx, owner, id, 'accept').expect(200);
      const { body: first } = await act(ctx, renter, id, 'payment', MOBILE_MONEY).expect(200);
      await simulate(ctx, admin, first.id, 'failure').expect(200);
      const { body } = await getBooking(ctx, renter, id).expect(200);
      expect(body.status).toBe('PENDING_PAYMENT');
      expect(subjectsOf(ctx, renter)).toContain('Paiement refusé');
      const { body: retry } = await act(ctx, renter, id, 'payment', MOBILE_MONEY).expect(200);
      expect(retry.id).not.toBe(first.id);
    });

    it('un paiement reçu après l’échéance est remboursé, la réservation expire', async () => {
      const { id } = await request();
      await act(ctx, owner, id, 'accept').expect(200);
      const { body: payment } = await act(ctx, renter, id, 'payment', MOBILE_MONEY).expect(200);
      ctx.clock.advanceHours(2);
      const { body: result } = await simulate(ctx, admin, payment.id, 'success').expect(200);
      expect(result.outcome).toBe('REFUNDED_LATE_PAYMENT');
      const { body } = await getBooking(ctx, renter, id).expect(200);
      expect(body.status).toBe('EXPIRED');
      expect(body.payments).toMatchObject({ paidAmount: 120_000, refundPendingAmount: 120_000 });
    });

    it('réservé à l’administration et aux paiements simulés', async () => {
      const { id } = await request();
      await act(ctx, owner, id, 'accept').expect(200);
      const { body: payment } = await act(ctx, renter, id, 'payment', MOBILE_MONEY).expect(200);
      await simulate(ctx, renter, payment.id, 'success').expect(403);
      const support = await staff(ctx, 'SUPPORT');
      await simulate(ctx, support, payment.id, 'success').expect(403);
    });
  });

  describe('décision forcée par l’administration (MFC-05B §9)', () => {
    it('l’administration accepte à la place du propriétaire, et c’est journalisé', async () => {
      const { id } = await request();
      const { body } = await ctx
        .http()
        .post(`/admin/bookings/${id}/accept`)
        .set(asUser(admin))
        .send({})
        .expect(200);
      expect(body).toMatchObject({ status: 'PENDING_PAYMENT', role: 'ADMIN' });
      const [event] = await ctx.dataSource.query(
        `SELECT metadata FROM security_events WHERE type = 'BOOKING_ADMIN_ACTION'`,
      );
      expect(event.metadata).toMatchObject({ action: 'FORCE_ACCEPT', bookingId: id });
    });

    it('le support consulte mais ne décide pas', async () => {
      const { id } = await request();
      const support = await staff(ctx, 'SUPPORT');
      await ctx.http().get(`/admin/bookings/${id}`).set(asUser(support)).expect(200);
      await ctx
        .http()
        .post(`/admin/bookings/${id}/refuse`)
        .set(asUser(support))
        .send({})
        .expect(403);
    });
  });
});

describe('MFC-05B Échéances planifiées dans BullMQ (Redis)', () => {
  let ctx: TestContext;
  let scheduler: BullBookingScheduler;

  beforeAll(async () => {
    ctx = await createTestApp((builder) =>
      builder.overrideProvider(BookingScheduler).useClass(BullBookingScheduler),
    );
    scheduler = ctx.app.get(BookingScheduler);
    await scheduler.queue.obliterate({ force: true });
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.clock.reset();
  });
  afterAll(async () => {
    await scheduler.queue.obliterate({ force: true });
    await ctx.app.close();
  });

  it('planifie l’échéance du propriétaire et l’applique à l’heure dite', async () => {
    const admin = await staff(ctx, 'ADMIN');
    const owner = await verifiedOwner(ctx, admin);
    const renter = await readyRenter(ctx, admin);
    const vehicleId = await bookableVehicle(ctx, owner, admin);
    const { body } = await requestBooking(ctx, renter, {
      vehicleId,
      startAt: inHours(ctx, 72),
      endAt: inHours(ctx, 120),
    }).expect(201);
    const job = await scheduler.queue.getJob(jobIdOf(BookingJob.OwnerResponse, body.id));
    expect(job?.opts.delay).toBeGreaterThan(2 * 3_600_000 - 120_000);

    ctx.clock.advanceHours(3);
    await scheduler.schedule({
      job: BookingJob.OwnerResponse,
      targetId: body.id,
      runAt: new Date(body.deadlines.response),
    });
    let status = 'PENDING_OWNER';
    for (let i = 0; i < 50 && status !== 'EXPIRED'; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      [{ status }] = await ctx.dataSource.query(`SELECT status FROM bookings WHERE id = $1`, [
        body.id,
      ]);
    }
    expect(status).toBe('EXPIRED');
  });
});
