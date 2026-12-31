import { registerAccount, RegisteredAccount } from './support/accounts';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import {
  approve,
  acceptAllDocuments,
  asUser,
  completeVehicle,
  createVehicle,
  historyActions,
  ownerVehicle,
  publishedVehicle,
  submit,
  VEHICLE,
  verifiedOwner,
} from './support/vehicles';

describe('MFC-03A Création et modification d’un véhicule', () => {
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

  describe('double envoi : en-tête Idempotency-Key', () => {
    const create = (account: RegisteredAccount, key: string, body: Record<string, unknown>) =>
      ctx.http().post('/me/vehicles').set(asUser(account)).set('Idempotency-Key', key).send(body);
    const vehicleCount = async () =>
      (await ctx.dataSource.query(`SELECT count(*)::int AS n FROM vehicles`))[0].n as number;
    const body = { ...VEHICLE, plateNumber: 'AB 7777 RB' };

    it('même clé, même requête : même réponse, un seul véhicule créé', async () => {
      const first = await create(owner, 'creation-1', body).expect(201);
      const again = await create(owner, 'creation-1', body).expect(201);
      expect(again.body).toEqual(first.body);
      expect(again.headers['idempotent-replayed']).toBe('true');
      expect(first.headers['idempotent-replayed']).toBeUndefined();
      expect(await vehicleCount()).toBe(1);
    });

    it('même clé pour une autre requête : refusée', async () => {
      await create(owner, 'creation-2', body).expect(201);
      const { body: error } = await create(owner, 'creation-2', {
        ...body,
        plateNumber: 'AB 8888 RB',
      }).expect(422);
      expect(error.code).toBe('IDEMPOTENCY_KEY_REUSED');
      expect(await vehicleCount()).toBe(1);
    });

    it('une clé vaut par utilisateur ; une erreur n’est pas mémorisée', async () => {
      const other = await verifiedOwner(ctx, admin);
      await create(owner, 'partagee', body).expect(201);
      await create(other, 'partagee', { ...body, plateNumber: 'AB 9999 RB' }).expect(201);
      expect(await vehicleCount()).toBe(2);
      await create(owner, 'echec', { ...body, plateNumber: 'AB 7777 RB' }).expect(409);
      await create(owner, 'echec', { ...body, plateNumber: 'AB 6666 RB' }).expect(201);
    });

    it('expire après la fenêtre de 24 h', async () => {
      await create(owner, 'ancienne', body).expect(201);
      await ctx.dataSource.query(
        `UPDATE idempotency_keys SET "expiresAt" = now() - interval '1 minute'`,
      );
      await create(owner, 'ancienne', body).expect(409);
    });

    it('refuse une clé mal formée', async () => {
      const { body: error } = await create(owner, 'clé invalide', body).expect(400);
      expect(error.code).toBe('IDEMPOTENCY_KEY_INVALID');
    });
  });

  describe('création', () => {
    it('enregistre un brouillon avec l’immatriculation normalisée', async () => {
      const { body } = await ctx
        .http()
        .post('/me/vehicles')
        .set(asUser(owner))
        .send({ brand: 'Toyota', model: 'Corolla', year: 2019, plateNumber: 'ab-1234 rb' })
        .expect(201);
      expect(body).toMatchObject({
        status: 'DRAFT',
        plateNumber: 'AB1234RB',
        brand: 'Toyota',
        readiness: { ready: false },
      });
      expect(body.readiness.missingFields).toEqual(
        expect.arrayContaining(['mileageKm', 'energy', 'location', 'dailyPrice']),
      );
    });

    it('exige un KYC validé (MFC-03A §6)', async () => {
      const unverified = await registerAccount(ctx, { roles: ['OWNER'] });
      const { body } = await ctx
        .http()
        .post('/me/vehicles')
        .set(asUser(unverified))
        .send(VEHICLE)
        .expect(403);
      expect(body).toMatchObject({ code: 'KYC_REQUIRED', details: { purpose: 'LISTING' } });
    });

    it('réserve la gestion des véhicules au rôle propriétaire', async () => {
      const driver = await registerAccount(ctx);
      await ctx.http().post('/me/vehicles').set(asUser(driver)).send(VEHICLE).expect(403);
    });

    it('signale un champ obligatoire manquant', async () => {
      const { body } = await ctx
        .http()
        .post('/me/vehicles')
        .set(asUser(owner))
        .send({ model: 'Corolla', year: 2019, plateNumber: 'AB1234RB' })
        .expect(400);
      expect(body.code).toBe('VALIDATION_FAILED');
      expect(body.message).toContain('marque');
    });

    it('refuse une immatriculation déjà utilisée', async () => {
      await createVehicle(ctx, owner, { plateNumber: 'AB 9999 RB' });
      const other = await verifiedOwner(ctx, admin);
      const { body } = await ctx
        .http()
        .post('/me/vehicles')
        .set(asUser(other))
        .send({ ...VEHICLE, plateNumber: 'ab9999rb' })
        .expect(409);
      expect(body.code).toBe('PLATE_ALREADY_USED');
    });

    it('refuse un VIN invalide ou déjà enregistré', async () => {
      const invalid = await ctx
        .http()
        .post('/me/vehicles')
        .set(asUser(owner))
        .send({ ...VEHICLE, vin: 'JTDBR32E72012345O' })
        .expect(422);
      expect(invalid.body.code).toBe('VIN_INVALID');

      await createVehicle(ctx, owner, { vin: 'JTDBR32E720123456' });
      const duplicate = await ctx
        .http()
        .post('/me/vehicles')
        .set(asUser(owner))
        .send({ ...VEHICLE, plateNumber: 'ZZ 0001 ZZ', vin: 'jtdbr32e720123456' })
        .expect(409);
      expect(duplicate.body.code).toBe('VIN_ALREADY_USED');
    });

    it('refuse des données incohérentes', async () => {
      const { body } = await ctx
        .http()
        .post('/me/vehicles')
        .set(asUser(owner))
        .send({ ...VEHICLE, energy: 'DIESEL', evRangeKm: 300 })
        .expect(422);
      expect(body).toMatchObject({
        code: 'VEHICLE_DATA_INCONSISTENT',
        details: { issues: ['EV_FIELDS_ON_THERMAL'] },
      });
    });

    it('refuse un pays hors de la zone couverte', async () => {
      const { body } = await ctx
        .http()
        .post('/me/vehicles')
        .set(asUser(owner))
        .send({ ...VEHICLE, countryCode: 'FR' })
        .expect(422);
      expect(body.code).toBe('COUNTRY_NOT_SUPPORTED');
    });
  });

  describe('consultation', () => {
    it('liste les véhicules du propriétaire', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await ctx.http().get('/me/vehicles').set(asUser(owner)).expect(200);
      expect(body).toEqual([expect.objectContaining({ id, status: 'DRAFT' })]);
    });

    it('cache le véhicule d’un autre propriétaire', async () => {
      const { id } = await createVehicle(ctx, owner);
      const other = await verifiedOwner(ctx, admin);
      const { body } = await ctx.http().get(`/me/vehicles/${id}`).set(asUser(other)).expect(404);
      expect(body.code).toBe('VEHICLE_NOT_FOUND');
      await ctx
        .http()
        .patch(`/me/vehicles/${id}`)
        .set(asUser(other))
        .send({ color: 'Rouge' })
        .expect(404);
    });
  });

  describe('critères d’acceptation', () => {
    it('une fiche complète peut être soumise à validation', async () => {
      const id = await completeVehicle(ctx, owner);
      const { body } = await submit(ctx, owner, id).expect(200);
      expect(body.status).toBe('PENDING_REVIEW');
    });

    it('une fiche incomplète reste en brouillon', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await submit(ctx, owner, id).expect(422);
      expect(body.code).toBe('VEHICLE_INCOMPLETE');
      expect(body.details.missingFields).toEqual(['dailyPrice', 'depositAmount']);
      expect(body.details.documents.missing).toEqual(['REGISTRATION', 'INSURANCE']);
      expect(body.details.photos).toEqual({ count: 0, min: 5 });
      expect((await ownerVehicle(ctx, owner, id)).body.status).toBe('DRAFT');
    });

    it('les modifications critiques déclenchent une nouvelle validation', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      const { body } = await ctx
        .http()
        .patch(`/me/vehicles/${id}`)
        .set(asUser(owner))
        .send({ plateNumber: 'CD 5678 RB' })
        .expect(200);
      expect(body.status).toBe('PENDING_REVIEW');
      await ctx.http().get(`/vehicles/${id}`).expect(404);
    });

    it('une modification non critique laisse l’annonce en ligne', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      const { body } = await ctx
        .http()
        .patch(`/me/vehicles/${id}`)
        .set(asUser(owner))
        .send({ mileageKm: 90_000 })
        .expect(200);
      expect(body).toMatchObject({ status: 'PUBLISHED', mileageKm: 90_000 });
    });

    it('chaque modification est enregistrée dans l’historique', async () => {
      const { id } = await createVehicle(ctx, owner);
      await ctx
        .http()
        .patch(`/me/vehicles/${id}`)
        .set(asUser(owner))
        .send({ color: 'Noir', mileageKm: 90_000 })
        .expect(200);
      const { body } = await ctx
        .http()
        .get(`/me/vehicles/${id}/history`)
        .set(asUser(owner))
        .expect(200);
      expect(body.map((entry: { action: string }) => entry.action)).toEqual(['CREATED', 'UPDATED']);
      expect(body[1].details.changes).toEqual({
        color: { from: 'Gris', to: 'Noir' },
        mileageKm: { from: 85_000, to: 90_000 },
      });
      expect(body[1].actorId).toBe(owner.id);
    });

    it('l’historique ne peut être ni modifié ni effacé', async () => {
      const { id } = await createVehicle(ctx, owner);
      await expect(
        ctx.dataSource.query(`DELETE FROM vehicle_history WHERE "vehicleId" = $1`, [id]),
      ).rejects.toThrow(/ajout seul/);
    });
  });

  describe('verrouillage', () => {
    it('fige la fiche pendant la validation', async () => {
      const id = await completeVehicle(ctx, owner);
      await submit(ctx, owner, id).expect(200);
      const { body } = await ctx
        .http()
        .patch(`/me/vehicles/${id}`)
        .set(asUser(owner))
        .send({ color: 'Noir' })
        .expect(409);
      expect(body.code).toBe('VEHICLE_LOCKED');
    });

    it('refuse de soumettre deux fois', async () => {
      const id = await completeVehicle(ctx, owner);
      await submit(ctx, owner, id).expect(200);
      const { body } = await submit(ctx, owner, id).expect(409);
      expect(body.code).toBe('VEHICLE_TRANSITION_FORBIDDEN');
    });
  });

  it('trace la publication dans l’historique', async () => {
    const id = await completeVehicle(ctx, owner);
    await submit(ctx, owner, id).expect(200);
    await acceptAllDocuments(ctx, admin, id);
    await approve(ctx, admin, id).expect(200);
    expect(await historyActions(ctx, owner, id)).toEqual(
      expect.arrayContaining(['CREATED', 'SUBMIT', 'APPROVE']),
    );
  });
});
