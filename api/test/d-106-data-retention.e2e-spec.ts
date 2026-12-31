import { DataRetentionService } from '../src/modules/administration/data-retention.service';
import { PrivateFileStorage } from '../src/storage/private-file-storage';
import { bearer, RegisteredAccount, registerAccount } from './support/accounts';
import { bookableVehicle, DAY, readyRenter } from './support/bookings';
import { JPEG, staff } from './support/kyc';
import { returnedBooking, submitReview } from './support/reviews';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

const YEAR = 365.25 * DAY;

describe('D-106 Conservation des données', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let bookingId: string;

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
    const vehicleId = await bookableVehicle(ctx, owner, admin);
    bookingId = await returnedBooking(ctx, { renter, owner, admin }, vehicleId);
  });
  afterAll(() => ctx.app.close());

  const purge = () => ctx.app.get(DataRetentionService).runDue();
  const files = () => ctx.app.get(PrivateFileStorage);
  const one = async (sql: string, ...params: unknown[]) =>
    (await ctx.dataSource.query<Record<string, unknown>[]>(sql, params))[0];
  const setting = (key: string, value: number) =>
    ctx
      .http()
      .patch(`/admin/settings/${key}`)
      .set(bearer(admin.accessToken))
      .send({ value, reason: 'Politique de conservation' })
      .expect(200);
  const writePhoto = async () => {
    await ctx
      .http()
      .post(`/bookings/${bookingId}/messages`)
      .set(bearer(renter.accessToken))
      .attach('file', JPEG, 'photo.jpg')
      .expect(201);
    const { key } = await one(
      `SELECT "storageKey" AS key FROM booking_messages WHERE "bookingId" = $1 AND "storageKey" IS NOT NULL`,
      bookingId,
    );
    return key as string;
  };
  const messageLeft = () =>
    one(
      `SELECT body, "storageKey" FROM booking_messages WHERE "bookingId" = $1 ORDER BY sequence DESC LIMIT 1`,
      bookingId,
    );

  it('efface les messages et leurs fichiers à la fin de la durée, une seule fois', async () => {
    const key = await writePhoto();
    await purge();
    expect((await messageLeft()).storageKey).toBe(key);

    ctx.clock.advance(3.1 * YEAR);
    await purge();
    expect(await messageLeft()).toEqual({
      body: 'Message effacé (fin de conservation)',
      storageKey: null,
    });
    await expect(files().read(key)).rejects.toThrow();

    await purge();
    const runs = await ctx.app.get(DataRetentionService).runs();
    expect(runs).toEqual([
      expect.objectContaining({ messages: 1, inspections: 0, reviews: 0, identities: 0 }),
    ]);
  });

  it('garde les preuves gelées et celles d’un litige', async () => {
    const key = await writePhoto();
    await ctx
      .http()
      .post('/admin/evidence-holds')
      .set(bearer(admin.accessToken))
      .send({ objectType: 'USER', objectId: renter.id, reason: 'Demande de la justice' })
      .expect(201);
    ctx.clock.advance(12 * YEAR);
    await purge();
    expect((await messageLeft()).storageKey).toBe(key);
  });

  it('retire les photos des états des lieux et garde les relevés', async () => {
    const key = await files().save('inspections', 'jpg', JPEG);
    const { id } = await one(
      `INSERT INTO inspections ("bookingId", phase, status, "mileageKm", "openedById", notes)
       VALUES ($1, 'CHECK_IN', 'ARCHIVED', 45000, $2, '{"RENTER":"Rayure"}')
       ON CONFLICT ("bookingId", phase) DO UPDATE SET notes = EXCLUDED.notes, "mileageKm" = 45000
       RETURNING id`,
      bookingId,
      renter.id,
    );
    await ctx.dataSource.query(
      `INSERT INTO inspection_media ("inspectionId", "bookingId", zone, kind, status, "storageKey",
                                     mime, bytes, sha256, "receivedAt", "uploadedById")
       VALUES ($1, $2, 'FRONT', 'PHOTO', 'ARCHIVED', $3, 'image/jpeg', 3, repeat('a', 64), now(), $4)`,
      [id, bookingId, key, renter.id],
    );
    ctx.clock.advance(9 * YEAR);
    await purge();
    await expect(files().read(key)).resolves.toBeDefined();

    ctx.clock.advance(1.1 * YEAR);
    await purge();
    await expect(files().read(key)).rejects.toThrow();
    expect(await one(`SELECT "mileageKm", notes FROM inspections WHERE id = $1`, id)).toMatchObject(
      { mileageKm: 45000, notes: {} },
    );
    expect(
      await one(`SELECT count(*)::int AS n FROM inspection_media WHERE "inspectionId" = $1`, id),
    ).toEqual({ n: 0 });
  });

  it('efface les textes des avis et garde la note', async () => {
    await submitReview(ctx, renter, bookingId, {
      rating: 5,
      comment: 'Véhicule propre, propriétaire ponctuel.',
    }).expect(200);
    await setting('retention.reviewYears', 2);
    ctx.clock.advance(2.1 * YEAR);
    await purge();
    expect(
      await one(`SELECT rating, comment FROM reviews WHERE "authorId" = $1`, renter.id),
    ).toEqual({ rating: 5, comment: null });
  });

  it('supprime les pièces d’identité d’un compte supprimé, après la durée', async () => {
    const documents = async () =>
      (await one(`SELECT count(*)::int AS n FROM kyc_documents WHERE "userId" = $1`, renter.id)).n;
    const before = await documents();
    expect(before).toBeGreaterThan(0);
    const { key } = await one(
      `SELECT "frontKey" AS key FROM kyc_documents WHERE "userId" = $1 LIMIT 1`,
      renter.id,
    );
    ctx.clock.advance(6 * YEAR);
    await purge();
    expect(await documents()).toBe(before);

    await ctx.dataSource.query(`UPDATE users SET status = 'DELETED' WHERE id = $1`, [renter.id]);
    await ctx.dataSource.query(
      `INSERT INTO security_events (type, result, "userId", "occurredAt")
       VALUES ('ACCOUNT_DELETED', 'SUCCESS', $1, now())`,
      [renter.id],
    );
    await purge();
    expect(await documents()).toBe(0);
    await expect(files().read(key as string)).rejects.toThrow();
  });

  it('montre les purges à l’administrateur seulement', async () => {
    const support = await staff(ctx, 'SUPPORT');
    const stranger = await registerAccount(ctx);
    const read = (who: RegisteredAccount) =>
      ctx.http().get('/admin/retention/runs').set(bearer(who.accessToken));
    for (const who of [support, stranger]) await read(who).expect(403);
    expect((await read(admin).expect(200)).body).toEqual([]);
  });
});
