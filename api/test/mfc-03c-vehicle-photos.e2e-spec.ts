import { RegisteredAccount } from './support/accounts';
import { staff, subjects } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import {
  asUser,
  createVehicle,
  insurance,
  photo,
  publishedVehicle,
  REGISTRATION,
  setPricing,
  submit,
  uploadDocument,
  uploadPhoto,
  verifiedOwner,
} from './support/vehicles';

describe('MFC-03C Gestion des photos et médias', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
  });
  afterAll(() => ctx.app.close());

  const addPhotos = async (vehicleId: string, count: number) => {
    let photos: { id: string; url: string; position: number; status: string }[] = [];
    for (let i = 0; i < count; i += 1) {
      photos = (await uploadPhoto(ctx, owner, vehicleId).expect(201)).body;
    }
    return photos;
  };

  describe('téléversement', () => {
    it('ajoute une photo en analyse, dans l’ordre d’arrivée, servie par URL publique', async () => {
      const { id } = await createVehicle(ctx, owner);
      const photos = await addPhotos(id, 2);
      expect(photos.map((p) => p.position)).toEqual([0, 1]);
      expect(photos[0]).toMatchObject({ status: 'PENDING' });
      const path = new URL(photos[0].url).pathname;
      const file = await ctx.http().get(path).expect(200);
      expect(file.headers['content-type']).toBe('image/jpeg');
    });

    it('Idempotency-Key : un téléversement renvoyé ne crée pas de doublon', async () => {
      const { id } = await createVehicle(ctx, owner);
      const content = photo();
      const send = () =>
        uploadPhoto(ctx, owner, id, content).set('Idempotency-Key', `photo-${id}`).expect(201);
      const first = await send();
      const again = await send();
      expect(again.body).toEqual(first.body);
      expect(again.headers['idempotent-replayed']).toBe('true');
      const [{ n }] = await ctx.dataSource.query(
        `SELECT count(*)::int AS n FROM vehicle_photos WHERE "vehicleId" = $1`,
        [id],
      );
      expect(n).toBe(1);
    });

    it('accepte une prise de vue indiquée', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await ctx
        .http()
        .post(`/me/vehicles/${id}/photos`)
        .set(asUser(owner))
        .field('angle', 'FRONT')
        .attach('file', photo(), 'avant.jpg')
        .expect(201);
      expect(body[0].angle).toBe('FRONT');
    });

    it('refuse un format autre que JPEG, PNG ou WebP', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await uploadPhoto(ctx, owner, id, Buffer.from('GIF89a…')).expect(415);
      expect(body.code).toBe('FILE_TYPE_UNSUPPORTED');
    });

    it('refuse une photo déjà présente dans l’annonce', async () => {
      const { id } = await createVehicle(ctx, owner);
      const same = photo();
      await uploadPhoto(ctx, owner, id, same).expect(201);
      const { body } = await uploadPhoto(ctx, owner, id, same).expect(409);
      expect(body.code).toBe('PHOTO_DUPLICATE');
    });

    it('refuse une photo au-delà du maximum configuré', async () => {
      const { id } = await createVehicle(ctx, owner);
      await addPhotos(id, 20);
      const { body } = await uploadPhoto(ctx, owner, id).expect(422);
      expect(body.code).toBe('PHOTO_LIMIT_REACHED');
    });
  });

  describe('organisation', () => {
    it('réordonne les photos et choisit la photo principale', async () => {
      const { id } = await createVehicle(ctx, owner);
      const [a, b, c] = await addPhotos(id, 3);
      const reordered = await ctx
        .http()
        .put(`/me/vehicles/${id}/photos/order`)
        .set(asUser(owner))
        .send({ photoIds: [c.id, a.id, b.id] })
        .expect(200);
      expect(reordered.body.map((p: { id: string }) => p.id)).toEqual([c.id, a.id, b.id]);

      const main = await ctx
        .http()
        .post(`/me/vehicles/${id}/photos/${b.id}/main`)
        .set(asUser(owner))
        .expect(200);
      expect(main.body[0].id).toBe(b.id);
      const vehicle = await ctx.http().get(`/me/vehicles/${id}`).set(asUser(owner)).expect(200);
      expect(vehicle.body.mainPhotoUrl).toBe(b.url);
    });

    it('refuse un ordre incomplet', async () => {
      const { id } = await createVehicle(ctx, owner);
      const [a] = await addPhotos(id, 2);
      const { body } = await ctx
        .http()
        .put(`/me/vehicles/${id}/photos/order`)
        .set(asUser(owner))
        .send({ photoIds: [a.id] })
        .expect(422);
      expect(body.code).toBe('PHOTO_ORDER_INVALID');
    });

    it('retire une photo en conservant son historique', async () => {
      const { id } = await createVehicle(ctx, owner);
      const [a, b] = await addPhotos(id, 2);
      const { body } = await ctx
        .http()
        .delete(`/me/vehicles/${id}/photos/${a.id}`)
        .set(asUser(owner))
        .expect(200);
      expect(body).toEqual([expect.objectContaining({ id: b.id, position: 0 })]);
      const [row] = await ctx.dataSource.query(`SELECT status FROM vehicle_photos WHERE id = $1`, [
        a.id,
      ]);
      expect(row.status).toBe('ARCHIVED');
      await ctx.http().get(new URL(a.url).pathname).expect(404);
      await ctx.http().get(new URL(b.url).pathname).expect(200);
    });

    it('refuse de descendre sous le minimum sur une annonce en ligne', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      const { body: photos } = await ctx
        .http()
        .get(`/me/vehicles/${id}/photos`)
        .set(asUser(owner))
        .expect(200);
      const { body } = await ctx
        .http()
        .delete(`/me/vehicles/${id}/photos/${photos[0].id}`)
        .set(asUser(owner))
        .expect(409);
      expect(body.code).toBe('PHOTOS_BELOW_MINIMUM');
    });
  });

  describe('critères d’acceptation', () => {
    it('une annonce ne peut être publiée sans le nombre minimum de photos configuré', async () => {
      const { id } = await createVehicle(ctx, owner);
      await setPricing(ctx, owner, id).expect(200);
      await uploadDocument(ctx, owner, id, REGISTRATION).expect(201);
      await uploadDocument(ctx, owner, id, insurance()).expect(201);
      await addPhotos(id, 4);
      const { body } = await submit(ctx, owner, id).expect(422);
      expect(body.details.photos).toEqual({ count: 4, min: 5 });
    });

    it('les images non conformes sont rejetées et ne comptent plus', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      const extra = (await uploadPhoto(ctx, owner, id).expect(201)).body.at(-1);
      const { body } = await ctx
        .http()
        .post(`/admin/vehicles/photos/${extra.id}/reject`)
        .set(asUser(admin))
        .send({ message: 'La plaque est masquée par un filigrane publicitaire.' })
        .expect(200);
      expect(body).toMatchObject({ status: 'REJECTED' });
      expect(subjects(ctx, owner)).toContain('Photo refusée');
      const publicView = await ctx.http().get(`/vehicles/${id}`).expect(200);
      expect(publicView.body.photos).toHaveLength(5);
    });

    it('une photo refusée n’est plus servie à son URL publique, et le redevient si validée', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      const extra = (await uploadPhoto(ctx, owner, id).expect(201)).body.at(-1);
      const path = new URL(extra.url).pathname;
      await ctx.http().get(path).expect(200);
      await ctx
        .http()
        .post(`/admin/vehicles/photos/${extra.id}/reject`)
        .set(asUser(admin))
        .send({ message: 'La plaque est masquée par un filigrane publicitaire.' })
        .expect(200);
      await ctx.http().get(path).expect(404);
      const { body: listed } = await ctx
        .http()
        .get(`/me/vehicles/${id}/photos`)
        .set(asUser(owner))
        .expect(200);
      expect(listed.find((p: { id: string }) => p.id === extra.id)).toMatchObject({
        status: 'REJECTED',
        url: null,
      });

      const { body: approved } = await ctx
        .http()
        .post(`/admin/vehicles/photos/${extra.id}/approve`)
        .set(asUser(admin))
        .expect(200);
      expect(approved.status).toBe('APPROVED');
      const file = await ctx.http().get(new URL(approved.url).pathname).expect(200);
      expect(file.headers['content-type']).toBe('image/jpeg');
    });

    it('la photo principale est celle affichée sur l’annonce publique', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      const { body: photos } = await ctx
        .http()
        .get(`/me/vehicles/${id}/photos`)
        .set(asUser(owner))
        .expect(200);
      await ctx
        .http()
        .post(`/me/vehicles/${id}/photos/${photos[3].id}/main`)
        .set(asUser(owner))
        .expect(200);
      const { body } = await ctx.http().get(`/vehicles/${id}`).expect(200);
      expect(body.mainPhotoUrl).toBe(photos[3].url);
      expect(body.photos[0].id).toBe(photos[3].id);
    });

    it('une photo ajoutée à une annonce en ligne n’est visible qu’après validation', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      const added = (await uploadPhoto(ctx, owner, id).expect(201)).body.at(-1);
      expect((await ctx.http().get(`/vehicles/${id}`).expect(200)).body.photos).toHaveLength(5);
      await ctx
        .http()
        .post(`/admin/vehicles/photos/${added.id}/approve`)
        .set(asUser(admin))
        .expect(200);
      expect((await ctx.http().get(`/vehicles/${id}`).expect(200)).body.photos).toHaveLength(6);
    });

    it('signale au modérateur une photo publiée sur un autre véhicule', async () => {
      const shared = photo();
      const { id: first } = await createVehicle(ctx, owner);
      await uploadPhoto(ctx, owner, first, shared).expect(201);
      const other = await verifiedOwner(ctx, admin);
      const { id: second } = await createVehicle(ctx, other);
      await uploadPhoto(ctx, other, second, shared).expect(201);
      const { body } = await ctx
        .http()
        .get(`/admin/vehicles/${second}`)
        .set(asUser(admin))
        .expect(200);
      expect(body.anomalies).toContain('DUPLICATE_PHOTO_ELSEWHERE');
      expect(body.photos[0].duplicateElsewhere).toBe(true);
    });

    it.todo('optimise et génère des miniatures après téléversement (non implémenté, voir dette)');
  });
});
