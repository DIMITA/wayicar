import { RegisteredAccount } from './support/accounts';
import {
  bookableVehicle,
  confirmedBooking,
  getBooking,
  inHours,
  readyRenter,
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

describe('MFC-08C / 08F Preuves, archivage et administration des états des lieux', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let support: RegisteredAccount;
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
    support = await staff(ctx, 'SUPPORT');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin, { depositAmount: 50_000 });
  });
  afterAll(() => ctx.app.close());

  const opened = async () => {
    const { id } = (await confirmedBooking(
      ctx,
      { renter, owner, admin },
      { vehicleId, startAt: inHours(ctx, 2), endAt: inHours(ctx, 50) },
    )) as { id: string };
    await openInspection(ctx, owner, id, 'check-in').expect(200);
    return id;
  };

  const eventsOf = async (bookingId: string, type: string) => {
    const rows: { actorRole: string }[] = await ctx.dataSource.query(
      `SELECT "actorRole" FROM inspection_events WHERE "bookingId" = $1 AND type = $2`,
      [bookingId, type],
    );
    return rows.map((row) => row.actorRole);
  };

  describe('photos et preuves (MFC-08C)', () => {
    it('un double envoi avec la même clé ne crée qu’une photo', async () => {
      const id = await opened();
      const photo = jpegPhoto();
      const send = () =>
        uploadPhoto(ctx, owner, id, 'check-in', 'FRONT', {}, photo).set(
          'Idempotency-Key',
          'photo-front-1',
        );
      const first = await send().expect(201);
      const replay = await send().expect(201);
      expect(replay.body.id).toBe(first.body.id);
      const { body } = await getInspection(ctx, owner, id, 'check-in').expect(200);
      expect(body.media).toHaveLength(1);
    });

    it('retrait par son auteur avant validation seulement, jamais d’une photo citée', async () => {
      const id = await opened();
      const { body: front } = await uploadPhoto(ctx, owner, id, 'check-in', 'FRONT').expect(201);
      const { body: rear } = await uploadPhoto(ctx, owner, id, 'check-in', 'REAR').expect(201);
      await ctx
        .http()
        .delete(`/bookings/${id}/inspections/check-in/media/${front.id}`)
        .set(asUser(renter))
        .expect(403);
      await declareDamage(ctx, owner, id, 'check-in', {
        type: 'SCRATCH_DENT',
        severity: 'MINOR',
        zone: 'REAR',
        description: 'Rayure existante',
        mediaIds: [rear.id],
      }).expect(201);
      const { body: inUse } = await ctx
        .http()
        .delete(`/bookings/${id}/inspections/check-in/media/${rear.id}`)
        .set(asUser(owner))
        .expect(409);
      expect(inUse.code).toBe('MEDIA_IN_USE');
      await ctx
        .http()
        .delete(`/bookings/${id}/inspections/check-in/media/${front.id}`)
        .set(asUser(owner))
        .expect(204);
      const { body } = await getInspection(ctx, renter, id, 'check-in').expect(200);
      expect(body.media.map((item: { id: string }) => item.id)).toEqual([rear.id]);
      expect(body.missing).toContain('PHOTO_FRONT');
    });

    it('contrôle d’intégrité : une empreinte altérée est détectée', async () => {
      const id = await opened();
      const { body: photo } = await uploadPhoto(ctx, owner, id, 'check-in', 'FRONT').expect(201);
      const { body: intact } = await ctx
        .http()
        .get(`/bookings/${id}/inspections/check-in/integrity`)
        .set(asUser(renter))
        .expect(200);
      expect(intact).toMatchObject({ intact: true, alteredMedia: [] });
      await ctx.dataSource.query(`UPDATE inspection_media SET sha256 = $1 WHERE id = $2`, [
        'f'.repeat(64),
        photo.id,
      ]);
      const { body: altered } = await ctx
        .http()
        .get(`/bookings/${id}/inspections/check-in/integrity`)
        .set(asUser(renter))
        .expect(200);
      expect(altered).toMatchObject({ intact: false, alteredMedia: [photo.id] });
      const { body } = await ctx.http().get(photo.url).set(asUser(renter)).expect(409);
      expect(body.code).toBe('INSPECTION_INTEGRITY_ANOMALY');
    });
  });

  describe('archivage et historique (MFC-08F)', () => {
    it('journal en ajout seul, consultations tracées une fois par fenêtre', async () => {
      const id = await opened();
      await getInspection(ctx, renter, id, 'check-in').expect(200);
      await getInspection(ctx, renter, id, 'check-in').expect(200);
      expect(await eventsOf(id, 'VIEWED')).toEqual(['OWNER', 'RENTER']);
      await expect(
        ctx.dataSource.query(`UPDATE inspection_events SET type = 'OPENED'`),
      ).rejects.toThrow(/ajout seul/);
    });
  });

  describe('administration', () => {
    const validated = async () => {
      const id = await opened();
      await completeInspection(ctx, { renter, owner }, id, 'check-in', {
        mileageKm: 12_000,
        fuelLevel: 'FULL',
      });
      const { body } = await getInspection(ctx, owner, id, 'check-in').expect(200);
      return { id, inspectionId: body.id as string, photoId: body.media[0].id as string };
    };

    it('recherche et détail avec l’historique', async () => {
      const { id, inspectionId } = await validated();
      const { body: page } = await ctx
        .http()
        .get(`/admin/inspections?bookingId=${id}`)
        .set(asUser(support))
        .expect(200);
      expect(page).toMatchObject({ total: 1, items: [{ id: inspectionId, phase: 'CHECK_IN' }] });
      const { body } = await ctx
        .http()
        .get(`/admin/inspections/${inspectionId}`)
        .set(asUser(support))
        .expect(200);
      expect(body.history.map((event: { type: string }) => event.type)).toEqual(
        expect.arrayContaining(['OPENED', 'SIGNED', 'VALIDATED']),
      );
      await ctx.http().get('/admin/inspections').set(asUser(renter)).expect(403);
    });

    it('correction après validation : administration seule, tracée, nouvelle empreinte', async () => {
      const { inspectionId } = await validated();
      const before = (
        await ctx.http().get(`/admin/inspections/${inspectionId}`).set(asUser(admin)).expect(200)
      ).body.inspection;
      await ctx
        .http()
        .post(`/admin/inspections/${inspectionId}/corrections`)
        .set(asUser(support))
        .send({ mileageKm: 12_100, reason: 'Erreur de saisie' })
        .expect(403);
      const { body } = await ctx
        .http()
        .post(`/admin/inspections/${inspectionId}/corrections`)
        .set(asUser(admin))
        .send({ mileageKm: 12_100, reason: 'Photo du compteur : 12 100 km' })
        .expect(201);
      expect(body.inspection).toMatchObject({ mileageKm: 12_100, version: before.version + 1 });
      expect(body.inspection.contentSha256).not.toBe(before.contentSha256);
      const corrected = body.history.find((event: { type: string }) => event.type === 'CORRECTED');
      expect(corrected.details).toMatchObject({
        before: { mileageKm: 12_000 },
        after: { mileageKm: 12_100 },
      });
    });

    it('suppression tracée d’une preuve validée, puis restauration', async () => {
      const { id, inspectionId, photoId } = await validated();
      await ctx
        .http()
        .delete(`/admin/inspections/${inspectionId}/media/${photoId}`)
        .set(asUser(admin))
        .send({ reason: 'Photo d’un autre véhicule' })
        .expect(200);
      const { body: party } = await getInspection(ctx, owner, id, 'check-in').expect(200);
      expect(party.media).toHaveLength(7);
      const { body } = await ctx
        .http()
        .post(`/admin/inspections/${inspectionId}/media/${photoId}/restore`)
        .set(asUser(support))
        .send({ reason: 'Erreur de manipulation' })
        .expect(201);
      expect(body.inspection.media).toHaveLength(8);
    });

    it('locataire absent : l’équipe valide l’état des lieux complet, la location démarre', async () => {
      const id = await opened();
      await photographAll(ctx, owner, id, 'check-in');
      await putReadings(ctx, owner, id, 'check-in', { mileageKm: 5, fuelLevel: 'HALF' }).expect(
        200,
      );
      expect((await signInspection(ctx, owner, id, 'check-in')).status).toBe(200);
      const { body: inspection } = await getInspection(ctx, owner, id, 'check-in').expect(200);
      const { body } = await ctx
        .http()
        .post(`/admin/inspections/${inspection.id}/validate`)
        .set(asUser(support))
        .send({ reason: 'Locataire injoignable, clés remises au gardien' })
        .expect(201);
      expect(body.inspection.status).toBe('VALIDATED');
      expect((await getBooking(ctx, owner, id)).body.status).toBe('IN_PROGRESS');
    });
  });
});
