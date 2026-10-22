import { RegisteredAccount } from './support/accounts';
import {
  bookableVehicle,
  confirmedBooking,
  getBooking,
  handover,
  inHours,
  readyRenter,
  subjectsOf,
} from './support/bookings';
import {
  completeInspection,
  declareDamage,
  getInspection,
  jpegPhoto,
  openInspection,
  photographAll,
  putReadings,
  signInspection,
  uploadPhoto,
} from './support/inspections';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, verifiedOwner } from './support/vehicles';

describe('MFC-08A / 08B États des lieux d’entrée et de sortie', () => {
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
      depositAmount: 100_000,
      includedKmPerDay: 250,
      extraKmPrice: 150,
    });
  });
  afterAll(() => ctx.app.close());

  const parties = () => ({ renter, owner });
  const confirmed = async () =>
    (
      (await confirmedBooking(
        ctx,
        { renter, owner, admin },
        { vehicleId, startAt: inHours(ctx, 2), endAt: inHours(ctx, 74) },
      )) as { id: string }
    ).id;

  describe('état des lieux d’entrée (MFC-08A)', () => {
    it('ouvert par le propriétaire, repris par le locataire : un seul état des lieux', async () => {
      const id = await confirmed();
      const { body: opened } = await openInspection(ctx, owner, id, 'check-in').expect(200);
      expect(opened).toMatchObject({ phase: 'CHECK_IN', status: 'DRAFT', version: 1 });
      expect(opened.missing).toEqual([
        'PHOTO_FRONT',
        'PHOTO_REAR',
        'PHOTO_LEFT',
        'PHOTO_RIGHT',
        'PHOTO_FRONT_RIGHT',
        'PHOTO_REAR_LEFT',
        'PHOTO_INTERIOR',
        'PHOTO_DASHBOARD',
        'MILEAGE',
        'FUEL_LEVEL',
      ]);
      expect(subjectsOf(ctx, renter)).toContain('État des lieux à compléter');
      const { body: same } = await openInspection(ctx, renter, id, 'check-in').expect(200);
      expect(same.id).toBe(opened.id);
    });

    it('photos horodatées par le serveur, avec la position du téléphone', async () => {
      const id = await confirmed();
      await openInspection(ctx, owner, id, 'check-in').expect(200);
      const { body: photo } = await uploadPhoto(ctx, renter, id, 'check-in', 'FRONT', {
        capturedAt: ctx.clock.now().toISOString(),
        latitude: '6.3654',
        longitude: '2.4183',
      }).expect(201);
      expect(photo).toMatchObject({
        zone: 'FRONT',
        kind: 'PHOTO',
        width: 1600,
        height: 1200,
        latitude: 6.3654,
        longitude: 2.4183,
        uploadedBy: 'RENTER',
        mine: true,
      });
      expect(photo.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(Math.abs(Date.parse(photo.receivedAt) - ctx.clock.now().getTime())).toBeLessThan(
        5_000,
      );
      const file = await ctx.http().get(photo.url).set(asUser(owner)).expect(200);
      expect(file.headers['content-type']).toBe('image/jpeg');
      expect(file.headers['cache-control']).toContain('no-store');
    });

    it('validation des deux parties : la location démarre, l’état des lieux est figé', async () => {
      const id = await confirmed();
      const validated = await completeInspection(ctx, parties(), id, 'check-in', {
        mileageKm: 48_210,
        fuelLevel: 'FULL',
      });
      expect(validated).toMatchObject({
        status: 'VALIDATED',
        mileageKm: 48_210,
        fuelLevel: 'FULL',
        missing: [],
        canEdit: false,
        signedByMe: true,
      });
      expect(validated.signatures.map((s: { party: string }) => s.party)).toEqual([
        'OWNER',
        'RENTER',
      ]);
      expect(validated.contentSha256).toMatch(/^[0-9a-f]{64}$/);
      const { body: booking } = await getBooking(ctx, renter, id).expect(200);
      expect(booking.status).toBe('IN_PROGRESS');
      expect(booking.checkIn).toMatchObject({ mileageKm: 48_210, fuelLevelPercent: 100 });
      expect(subjectsOf(ctx, renter)).toContain('État des lieux validé');

      const { body } = await putReadings(ctx, owner, id, 'check-in', { mileageKm: 1 }).expect(409);
      expect(body.code).toBe('INSPECTION_LOCKED');
      await uploadPhoto(ctx, owner, id, 'check-in', 'OTHER').expect(409);
    });

    it('toute modification efface les signatures : on ne valide que ce qu’on a vu', async () => {
      const id = await confirmed();
      await openInspection(ctx, owner, id, 'check-in').expect(200);
      await photographAll(ctx, owner, id, 'check-in');
      await putReadings(ctx, owner, id, 'check-in', { mileageKm: 1_000, fuelLevel: 'HALF' }).expect(
        200,
      );
      const { body: before } = await getInspection(ctx, renter, id, 'check-in').expect(200);
      expect((await signInspection(ctx, owner, id, 'check-in')).body.status).toBe(
        'PENDING_SIGNATURES',
      );
      await putReadings(ctx, renter, id, 'check-in', { fuelLevel: 'THREE_QUARTERS' }).expect(200);
      const { body: stale } = await ctx
        .http()
        .post(`/bookings/${id}/inspections/check-in/sign`)
        .set(asUser(renter))
        .send({ version: before.version })
        .expect(409);
      expect(stale.code).toBe('INSPECTION_VERSION_CHANGED');
      const { body: reset } = await getInspection(ctx, owner, id, 'check-in').expect(200);
      expect(reset).toMatchObject({ status: 'DRAFT', signatures: [], signedByMe: false });
    });

    it('refus de validation : motif transmis, saisie rouverte', async () => {
      const id = await confirmed();
      await openInspection(ctx, owner, id, 'check-in').expect(200);
      const { body } = await ctx
        .http()
        .post(`/bookings/${id}/inspections/check-in/refuse`)
        .set(asUser(renter))
        .send({ reason: 'Le kilométrage ne correspond pas au compteur' })
        .expect(200);
      expect(body.status).toBe('REFUSED');
      expect(body.refusal).toMatchObject({ party: 'RENTER' });
      expect(subjectsOf(ctx, owner)).toContain('État des lieux refusé');
      await putReadings(ctx, owner, id, 'check-in', { mileageKm: 12 }).expect(200);
    });

    it('dommage existant noté au départ, sans montant : reconnu à la validation', async () => {
      const id = await confirmed();
      await completeInspection(
        ctx,
        parties(),
        id,
        'check-in',
        { mileageKm: 10, fuelLevel: 'FULL' },
        async ([front]) => {
          const { body } = await declareDamage(ctx, renter, id, 'check-in', {
            type: 'SCRATCH_DENT',
            severity: 'MINOR',
            zone: 'FRONT',
            description: 'Rayure sur le pare-chocs avant',
            mediaIds: [front],
            estimatedAmount: 10_000,
          }).expect(422);
          expect(body.code).toBe('DAMAGE_AMOUNT_NOT_ALLOWED');
          await declareDamage(ctx, renter, id, 'check-in', {
            type: 'SCRATCH_DENT',
            severity: 'MINOR',
            zone: 'FRONT',
            description: 'Rayure sur le pare-chocs avant',
            mediaIds: [front],
          }).expect(201);
          expect(subjectsOf(ctx, owner)).toContain('Dommage signalé');
        },
      );
      const { body } = await getInspection(ctx, owner, id, 'check-in').expect(200);
      expect(body.damages).toEqual([
        expect.objectContaining({ zone: 'FRONT', status: 'VALIDATED', declaredBy: 'RENTER' }),
      ]);
    });

    it('cas d’erreur : photos manquantes, photo floue ou ancienne, format inconnu, tiers', async () => {
      const id = await confirmed();
      await openInspection(ctx, owner, id, 'check-in').expect(200);
      const incomplete = await signInspection(ctx, owner, id, 'check-in');
      expect(incomplete.status).toBe(409);
      expect(incomplete.body.code).toBe('INSPECTION_INCOMPLETE');

      const small = await uploadPhoto(ctx, owner, id, 'check-in', 'FRONT', {}, jpegPhoto(640, 480));
      expect(small.status).toBe(422);
      expect(small.body.code).toBe('MEDIA_RESOLUTION_TOO_LOW');

      const old = await uploadPhoto(ctx, owner, id, 'check-in', 'FRONT', {
        capturedAt: new Date(ctx.clock.now().getTime() - 2 * 86_400_000).toISOString(),
      });
      expect(old.body.code).toBe('MEDIA_CAPTURE_TIME_INVALID');

      const text = await ctx
        .http()
        .post(`/bookings/${id}/inspections/check-in/media`)
        .set(asUser(owner))
        .field('zone', 'FRONT')
        .attach('file', Buffer.from('pas une image'), 'note.txt')
        .expect(415);
      expect(text.body.code).toBe('MEDIA_FORMAT_UNSUPPORTED');

      const stranger = await readyRenter(ctx, admin);
      await getInspection(ctx, stranger, id, 'check-in').expect(404);
      await getInspection(ctx, admin, id, 'check-in').expect(200);
    });
  });

  describe('état des lieux de sortie (MFC-08B)', () => {
    const started = async () => {
      const id = await confirmed();
      await handover(ctx, 'check-in', parties(), id, { mileageKm: 48_210, fuelLevelPercent: 100 });
      return id;
    };

    it('impossible tant que la location n’a pas démarré', async () => {
      const id = await confirmed();
      const { body } = await openInspection(ctx, owner, id, 'check-out').expect(409);
      expect(body.code).toBe('BOOKING_TRANSITION_FORBIDDEN');
    });

    it('retour conforme (écran 18) : location terminée, rapport sans écart, états archivés', async () => {
      const id = await started();
      await completeInspection(ctx, parties(), id, 'check-out', {
        mileageKm: 48_790,
        fuelLevel: 'FULL',
      });
      const { body: booking } = await getBooking(ctx, renter, id).expect(200);
      expect(booking.status).toBe('COMPLETED');
      const { body } = await ctx
        .http()
        .get(`/bookings/${id}/inspections`)
        .set(asUser(renter))
        .expect(200);
      expect(body.checkIn.status).toBe('ARCHIVED');
      expect(body.checkOut.status).toBe('ARCHIVED');
      expect(body.report).toMatchObject({
        status: 'NO_DISCREPANCY',
        lines: [],
        totalAmount: 0,
        claim: null,
      });
      expect(body.report.items[0]).toEqual({
        element: 'MILEAGE',
        checkIn: 48_210,
        checkOut: 48_790,
        delta: 580,
        significant: false,
      });
    });

    it('kilométrage incohérent refusé, accessoire inconnu refusé', async () => {
      const id = await started();
      await openInspection(ctx, owner, id, 'check-out').expect(200);
      const { body } = await putReadings(ctx, renter, id, 'check-out', {
        mileageKm: 48_000,
      }).expect(422);
      expect(body.code).toBe('MILEAGE_INCONSISTENT');
      const { body: accessory } = await putReadings(ctx, renter, id, 'check-out', {
        accessories: ['JETSKI'],
      }).expect(422);
      expect(accessory.code).toBe('ACCESSORY_UNKNOWN');
    });
  });
});
