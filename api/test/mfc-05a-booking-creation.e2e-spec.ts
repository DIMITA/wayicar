import { BookingJob } from '../src/modules/bookings/ports/booking-scheduler';
import { grantRole, RegisteredAccount, registerAccount } from './support/accounts';
import {
  bookableVehicle,
  eventTypes,
  getBooking,
  HOUR,
  inHours,
  readyRenter,
  requestBooking,
  subjectsOf,
} from './support/bookings';
import { staff, submittedDriver } from './support/kyc';
import { COTONOU, searchIds } from './support/search';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, completeVehicle, verifiedOwner } from './support/vehicles';

describe('MFC-05A Création d’une réservation', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;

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
  });
  afterAll(() => ctx.app.close());

  const period = (ctx: TestContext) => ({ startAt: inHours(ctx, 72), endAt: inHours(ctx, 120) });

  describe('devis avant confirmation (MFC-05 §5)', () => {
    it('détaille location, options, caution et politique d’annulation, sans compte', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin, { depositAmount: 100_000 });
      const { body } = await ctx
        .http()
        .post('/bookings/quote')
        .send({ vehicleId, ...period(ctx) })
        .expect(200);
      expect(body.available).toBe(true);
      expect(body.price).toEqual({
        currency: 'XOF',
        rentalAmount: 70_000,
        optionsAmount: 0,
        subtotal: 70_000,
        serviceFeeAmount: 0,
        depositAmount: 100_000,
        totalAmount: 170_000,
        lines: [
          { kind: 'RENTAL', amount: 70_000 },
          { kind: 'DEPOSIT', amount: 100_000 },
        ],
      });
      expect(body.price.commissionAmount).toBeUndefined();
      expect(body.cancellation.policy).toBe('MODERATE');
      expect(body.cancellation.tiers.length).toBeGreaterThan(0);
      expect(body.ownerResponseHours).toBe(2);
    });
  });

  describe('critère : une demande valide est créée avec toutes les informations requises', () => {
    it('crée une demande en attente du propriétaire, prix figé, échéance de 2 h', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin, { depositAmount: 50_000 });
      const { body } = await requestBooking(ctx, renter, {
        vehicleId,
        ...period(ctx),
        message: 'Bonjour, je viens de l’aéroport.',
        expectedTotalAmount: 120_000,
      }).expect(201);
      expect(body).toMatchObject({
        status: 'PENDING_OWNER',
        role: 'RENTER',
        reference: expect.stringMatching(/^WC-[0-9A-Z]{8}$/),
        renterMessage: 'Bonjour, je viens de l’aéroport.',
        days: 2,
        price: { subtotal: 70_000, depositAmount: 50_000, totalAmount: 120_000 },
        deposit: { amount: 50_000, status: null },
        actions: ['CANCEL'],
      });
      expect(body.vehicle.address).toBeNull();
      expect(body.vehicle.plateNumber).toBeNull();
      const deadline = new Date(body.deadlines.response).getTime();
      expect(deadline - Date.parse(body.createdAt)).toBeGreaterThan(2 * HOUR - 60_000);
      expect(deadline - Date.parse(body.createdAt)).toBeLessThanOrEqual(2 * HOUR + 60_000);
      expect(ctx.scheduler.find(BookingJob.OwnerResponse, body.id)?.runAt.toISOString()).toBe(
        body.deadlines.response,
      );
    });

    it('le propriétaire voit sa part, la commission configurée et peut décider', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      const { body: created } = await requestBooking(ctx, renter, {
        vehicleId,
        ...period(ctx),
      }).expect(201);
      const { body } = await getBooking(ctx, owner, created.id).expect(200);
      expect(body.role).toBe('OWNER');
      expect(body.price).toMatchObject({
        commissionPercent: 25,
        commissionAmount: 17_500,
        ownerPayoutAmount: 52_500,
      });
      expect(body.actions).toEqual(['ACCEPT', 'REFUSE']);
    });

    it('réservation instantanée : paiement attendu tout de suite (MFC-05A §6, D-002)', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin, {}, { instantBooking: true });
      const { body } = await requestBooking(ctx, renter, { vehicleId, ...period(ctx) }).expect(201);
      expect(body.status).toBe('PENDING_PAYMENT');
      expect(body.actions).toEqual(['PAY', 'CANCEL']);
      expect(body.deadlines.response).toBeNull();
      expect(ctx.scheduler.find(BookingJob.PaymentDeadline, body.id)).toBeDefined();
      expect(subjectsOf(ctx, renter)).toContain('Réservation instantanée : finalisez le paiement');
    });

    it('intègre les options choisies au montant total', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      await ctx
        .http()
        .put(`/me/vehicles/${vehicleId}/features`)
        .set(asUser(owner))
        .send({ equipment: [], options: [{ code: 'CHILD_SEAT', price: 2_000, unit: 'PER_DAY' }] })
        .expect(200);
      const { body } = await requestBooking(ctx, renter, {
        vehicleId,
        ...period(ctx),
        options: ['CHILD_SEAT'],
      }).expect(201);
      expect(body.price).toMatchObject({
        rentalAmount: 70_000,
        optionsAmount: 4_000,
        totalAmount: 74_000,
      });
      expect(body.options).toEqual(['CHILD_SEAT']);
    });
  });

  describe('double envoi de la demande (Idempotency-Key)', () => {
    it('même clé : même réservation, une seule demande', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      const dates = period(ctx);
      const send = () =>
        requestBooking(ctx, renter, { vehicleId, ...dates })
          .set('Idempotency-Key', 'demande-1')
          .expect(201);
      const first = await send();
      const again = await send();
      expect(again.body.id).toBe(first.body.id);
      const [{ n }] = await ctx.dataSource.query(`SELECT count(*)::int AS n FROM bookings`);
      expect(n).toBe(1);
    });
  });

  describe('critère : le prix affiché correspond au prix enregistré', () => {
    it('refuse la demande si le total affiché n’est plus le bon', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      const { body } = await requestBooking(ctx, renter, {
        vehicleId,
        ...period(ctx),
        expectedTotalAmount: 60_000,
      }).expect(409);
      expect(body.code).toBe('BOOKING_PRICE_CHANGED');
      expect(body.details).toEqual({ totalAmount: 70_000 });
    });

    it('un changement de tarif ne modifie pas une réservation existante', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      const { body } = await requestBooking(ctx, renter, { vehicleId, ...period(ctx) }).expect(201);
      await ctx
        .http()
        .put(`/me/vehicles/${vehicleId}/pricing`)
        .set(asUser(owner))
        .send({ dailyPrice: 90_000 })
        .expect(200);
      const { body: after } = await getBooking(ctx, renter, body.id).expect(200);
      expect(after.price.totalAmount).toBe(70_000);
    });
  });

  describe('critère : chaque création est historisée et notifiée', () => {
    it('trace la demande, notifie le propriétaire (action requise) et le locataire', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      const { body } = await requestBooking(ctx, renter, {
        vehicleId,
        ...period(ctx),
        message: 'Je suis joignable sur WhatsApp.',
      }).expect(201);
      expect(await eventTypes(ctx, renter, body.id)).toEqual(['CREATED']);
      expect(subjectsOf(ctx, owner)).toContain('Nouvelle demande de réservation');
      expect(subjectsOf(ctx, renter)).toContain('Demande de réservation envoyée');
      const toOwner = ctx.messages
        .messagesTo(owner.email)
        .find((message) => message.subject === 'Nouvelle demande de réservation');
      expect(toOwner?.text).toContain('Je suis joignable sur WhatsApp.');
      expect(toOwner?.text).toContain(body.reference);
    });
  });

  describe('cas d’erreur (MFC-05A §8)', () => {
    it('KYC incomplet', async () => {
      const unverified = await submittedDriver(ctx);
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      const { body } = await requestBooking(ctx, unverified, { vehicleId, ...period(ctx) }).expect(
        403,
      );
      expect(body.code).toBe('KYC_REQUIRED');
    });

    it('permis expiré à la date de l’horloge du service (Clock, pas l’horloge système)', async () => {
      await ctx.dataSource.query(
        `UPDATE kyc_documents SET "expiryDate" = (now() + interval '2 days')::date
          WHERE "userId" = $1 AND type = 'DRIVING_LICENCE'`,
        [renter.id],
      );
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      ctx.clock.advanceHours(24 * 3);
      const { body } = await requestBooking(ctx, renter, { vehicleId, ...period(ctx) }).expect(403);
      expect(body.code).toBe('KYC_REQUIRED');
    });

    it('profil incomplet avant la première réservation (RM-PROF-004, BR-01)', async () => {
      await ctx.dataSource.query(
        `UPDATE users SET "emailVerifiedAt" = NULL, address = NULL, city = NULL WHERE id = $1`,
        [renter.id],
      );
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      const { body } = await requestBooking(ctx, renter, { vehicleId, ...period(ctx) }).expect(422);
      expect(body.code).toBe('PROFILE_INCOMPLETE');
      expect(body.details.missing).toEqual(['emailVerified', 'address', 'city']);
    });

    it('réserver son propre véhicule', async () => {
      await grantRole(ctx.dataSource, owner.id, 'DRIVER');
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      const { body } = await requestBooking(ctx, owner, { vehicleId, ...period(ctx) }).expect(422);
      expect(body.code).toBe('BOOKING_OWN_VEHICLE');
    });

    it('un compte sans rôle conducteur ne réserve pas', async () => {
      const otherOwner = await registerAccount(ctx, { roles: ['OWNER'] });
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      await requestBooking(ctx, otherOwner, { vehicleId, ...period(ctx) }).expect(403);
    });

    it('véhicule non publié', async () => {
      const vehicleId = await completeVehicle(ctx, owner);
      const { body } = await requestBooking(ctx, renter, { vehicleId, ...period(ctx) }).expect(404);
      expect(body.code).toBe('VEHICLE_NOT_FOUND');
    });

    it('dates invalides, départ trop proche ou trop lointain', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      const invalid = await requestBooking(ctx, renter, {
        vehicleId,
        startAt: inHours(ctx, 48),
        endAt: inHours(ctx, 24),
      }).expect(422);
      expect(invalid.body.code).toBe('BOOKING_PERIOD_INVALID');
      const soon = await requestBooking(ctx, renter, {
        vehicleId,
        startAt: inHours(ctx, 0.5),
        endAt: inHours(ctx, 30),
      }).expect(422);
      expect(soon.body.code).toBe('BOOKING_START_TOO_SOON');
      expect(soon.body.message).toBe("Le départ doit être prévu au moins 1 h à l'avance.");
      const far = await requestBooking(ctx, renter, {
        vehicleId,
        startAt: inHours(ctx, 400 * 24),
        endAt: inHours(ctx, 401 * 24),
      }).expect(422);
      expect(far.body.code).toBe('BOOKING_START_TOO_FAR');
    });

    it('durée hors des limites du véhicule', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin, { minRentalDays: 3 });
      const { body } = await requestBooking(ctx, renter, { vehicleId, ...period(ctx) }).expect(422);
      expect(body.code).toBe('RENTAL_DURATION_OUT_OF_RANGE');
    });

    it('option non proposée', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      const { body } = await requestBooking(ctx, renter, {
        vehicleId,
        ...period(ctx),
        options: ['ROOF_RACK'],
      }).expect(422);
      expect(body.code).toBe('OPTION_NOT_OFFERED');
    });

    it('conditions de location non acceptées', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      await requestBooking(ctx, renter, {
        vehicleId,
        ...period(ctx),
        acceptRentalTerms: false,
      }).expect(400);
    });

    it('période bloquée par le propriétaire', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      await ctx
        .http()
        .post(`/me/vehicles/${vehicleId}/blocks`)
        .set(asUser(owner))
        .send({ startAt: inHours(ctx, 96), endAt: inHours(ctx, 100) })
        .expect(201);
      const { body } = await requestBooking(ctx, renter, { vehicleId, ...period(ctx) }).expect(409);
      expect(body).toMatchObject({
        code: 'VEHICLE_UNAVAILABLE',
        details: { reasons: ['BLOCKED'] },
      });
    });
  });

  describe('critère : les conflits de calendrier sont détectés (BR-03)', () => {
    it('refuse une demande qui chevauche une demande en cours', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      await requestBooking(ctx, renter, { vehicleId, ...period(ctx) }).expect(201);
      const other = await readyRenter(ctx, admin);
      const { body } = await requestBooking(ctx, other, {
        vehicleId,
        startAt: inHours(ctx, 100),
        endAt: inHours(ctx, 150),
      }).expect(409);
      expect(body).toMatchObject({ code: 'VEHICLE_UNAVAILABLE', details: { reasons: ['BOOKED'] } });
    });

    it('accepte une demande qui commence au retour de la précédente', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      await requestBooking(ctx, renter, { vehicleId, ...period(ctx) }).expect(201);
      const other = await readyRenter(ctx, admin);
      await requestBooking(ctx, other, {
        vehicleId,
        startAt: period(ctx).endAt,
        endAt: inHours(ctx, 150),
      }).expect(201);
    });

    it('des demandes simultanées sur le même créneau : une seule aboutit', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      const renters = [renter];
      for (let i = 0; i < 4; i += 1) renters.push(await readyRenter(ctx, admin));
      const responses = await Promise.all(
        renters.map((account, i) =>
          requestBooking(ctx, account, {
            vehicleId,
            startAt: inHours(ctx, 72 + i),
            endAt: inHours(ctx, 120 + i),
          }),
        ),
      );
      const statuses = responses.map((response) => response.status).sort();
      expect(statuses).toEqual([201, 409, 409, 409, 409]);
      const [{ count }]: { count: string }[] = await ctx.dataSource.query(
        `SELECT count(*) FROM bookings WHERE "vehicleId" = $1`,
        [vehicleId],
      );
      expect(Number(count)).toBe(1);
    });

    it('la base refuse elle-même deux réservations actives qui se chevauchent', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      const { body } = await requestBooking(ctx, renter, { vehicleId, ...period(ctx) }).expect(201);
      await expect(
        ctx.dataSource.query(
          `INSERT INTO bookings (reference, "vehicleId", "renterId", "ownerId", status, "startAt", "endAt",
             "instantBooking", "rentalAmount", "optionsAmount", subtotal, "renterServiceFeePercent",
             "serviceFeeAmount", "depositAmount", "totalAmount", "commissionPercent", "commissionAmount",
             "ownerPayoutAmount", quote, "cancellationPolicy", "cancellationTiers", "renterTermsAcceptedAt")
           SELECT 'WC-DOUBLON1', "vehicleId", "renterId", "ownerId", 'CONFIRMED', "startAt" + interval '1 hour',
             "endAt", false, 0, 0, 0, 0, 0, 0, 0, 25, 0, 0, quote, 'MODERATE', '[]', now()
           FROM bookings WHERE id = $1`,
          [body.id],
        ),
      ).rejects.toMatchObject({ driverError: { code: '23P01' } });
    });
  });

  describe('critère : une réservation valide bloque immédiatement le créneau (MFC-05 §11)', () => {
    it('apparaît au calendrier du propriétaire et disparaît de la recherche', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      const { body } = await requestBooking(ctx, renter, { vehicleId, ...period(ctx) }).expect(201);
      const { body: calendar } = await ctx
        .http()
        .get(`/me/vehicles/${vehicleId}/calendar`)
        .query({ from: inHours(ctx, 0), to: inHours(ctx, 240) })
        .set(asUser(owner))
        .expect(200);
      expect(calendar.entries).toEqual([
        expect.objectContaining({ id: body.id, type: 'RESERVED' }),
      ]);
      expect(await searchIds(ctx, { ...COTONOU, ...period(ctx) })).not.toContain(vehicleId);
      expect(
        await searchIds(ctx, { ...COTONOU, startAt: inHours(ctx, 200), endAt: inHours(ctx, 240) }),
      ).toContain(vehicleId);
    });

    it('empêche le propriétaire d’archiver le véhicule réservé (MFC-03I)', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      await requestBooking(ctx, renter, { vehicleId, ...period(ctx) }).expect(201);
      const { body } = await ctx
        .http()
        .post(`/me/vehicles/${vehicleId}/archive`)
        .set(asUser(owner))
        .expect(409);
      expect(body.code).toBe('VEHICLE_HAS_ACTIVE_BOOKINGS');
    });

    it('empêche le locataire de désactiver son compte (RM-PROF-006)', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      await requestBooking(ctx, renter, { vehicleId, ...period(ctx) }).expect(201);
      const { body } = await ctx
        .http()
        .post('/me/deactivate')
        .set(asUser(renter))
        .send({ password: renter.password })
        .expect(409);
      expect(body.code).toBe('ACTIVE_RESERVATION');
    });

    it('une demande échue ne bloque plus le créneau, même avant la tâche d’expiration', async () => {
      const vehicleId = await bookableVehicle(ctx, owner, admin);
      await requestBooking(ctx, renter, { vehicleId, ...period(ctx) }).expect(201);
      ctx.clock.advanceHours(3);
      const other = await readyRenter(ctx, admin);
      await requestBooking(ctx, other, {
        vehicleId,
        startAt: inHours(ctx, 72),
        endAt: inHours(ctx, 110),
      }).expect(201);
    });
  });
});
