import type { Response } from 'supertest';
import { bearer, RegisteredAccount, registerAccount } from './support/accounts';
import { bookableVehicle, inHours, readyRenter, requestBooking } from './support/bookings';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { isoIn, ownerVehicle, uniquePlate, verifiedOwner } from './support/vehicles';

describe('WF-36 Gestion multi-véhicules', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let manager: RegisteredAccount;
  let vehicleId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.clock.reset();
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    manager = await registerAccount(ctx);
    vehicleId = await bookableVehicle(ctx, owner, admin);
  });
  afterAll(() => ctx.app.close());

  const send = (method: 'get' | 'post' | 'put' | 'delete', path: string, who: RegisteredAccount) =>
    ctx.http()[method](path).set(bearer(who.accessToken));
  const acting = (method: 'get' | 'post' | 'put' | 'delete', path: string, who = manager) =>
    send(method, path, who).set('X-Acting-For', owner.id);

  const invite = async (permissions: string[]): Promise<string> => {
    const { body } = await send('post', '/me/fleet/members', owner)
      .send({ phone: manager.phone, permissions })
      .expect(201);
    return body.id as string;
  };
  const enrol = async (permissions: string[]): Promise<string> => {
    const id = await invite(permissions);
    await send('post', `/me/fleet-memberships/${id}/accept`, manager).expect(204);
    return id;
  };

  describe('gestionnaires', () => {
    it('n’ouvre aucun droit avant l’acceptation', async () => {
      const id = await invite(['CALENDAR']);
      const path = `/me/vehicles/${vehicleId}/calendar?from=${isoIn(0)}&to=${isoIn(9)}`;
      await acting('get', path).expect(403);
      const { body } = await send('get', '/me/fleet-memberships', manager).expect(200);
      expect(body).toEqual([expect.objectContaining({ id, ownerId: owner.id, status: 'INVITED' })]);
      await send('post', `/me/fleet-memberships/${id}/accept`, manager).expect(204);
      await acting('get', path).expect(200);
    });

    it('limite le gestionnaire à ses droits et garde la trace de ses actions', async () => {
      await enrol(['CALENDAR']);
      const block = { startAt: isoIn(5), endAt: isoIn(6) };
      await acting('post', `/me/vehicles/${vehicleId}/blocks`).send(block).expect(201);
      await acting('put', `/me/vehicles/${vehicleId}/pricing`)
        .send({ dailyPrice: 1_000 })
        .expect(403);
      await acting('get', '/me/bookings').expect(403);
      const { body } = await send('get', '/me/fleet/actions', owner).expect(200);
      expect(body).toEqual([expect.objectContaining({ method: 'POST', permission: 'CALENDAR' })]);
    });

    it('garde l’argent, l’identité et la gestion des droits au propriétaire', async () => {
      await enrol(['VEHICLES', 'CALENDAR', 'PRICING', 'BOOKINGS', 'REPORTS']);
      for (const path of ['/me', '/me/wallet', '/me/kyc', '/me/fleet/members']) {
        await acting('get', path).expect(403);
      }
      await acting('delete', `/me/vehicles/${vehicleId}`).expect(403);
    });

    it('voit les locations du parc, jamais celles que le propriétaire fait lui-même', async () => {
      await enrol(['BOOKINGS']);
      const renter = await readyRenter(ctx, admin);
      const period = { startAt: inHours(ctx, 72), endAt: inHours(ctx, 96) };
      const { body: rented } = await requestBooking(ctx, renter, { vehicleId, ...period });
      const { body: own } = await requestBooking(ctx, renter, {
        vehicleId,
        startAt: inHours(ctx, 120),
        endAt: inHours(ctx, 144),
      });
      const other = await verifiedOwner(ctx, admin);
      await ctx.dataSource.query(
        `UPDATE bookings SET "renterId" = $1, "ownerId" = $2 WHERE id = $3`,
        [owner.id, other.id, own.id],
      );
      const { body } = await acting('get', '/me/bookings').expect(200);
      expect(body.items.map((item: { id: string }) => item.id)).toEqual([rented.id]);
      const { body: asRenter } = await acting('get', '/me/bookings?role=RENTER').expect(200);
      expect(asRenter.total).toBe(1);
      await acting('get', `/bookings/${own.id as string}`).expect(403);
      await acting('post', `/bookings/${rented.id as string}/accept`)
        .send({})
        .expect(200);
    });

    it('perd l’accès dès que le propriétaire le retire', async () => {
      const id = await enrol(['VEHICLES']);
      await acting('get', '/me/vehicles').expect(200);
      await send('delete', `/me/fleet/members/${id}`, owner).expect(204);
      await acting('get', '/me/vehicles').expect(403);
    });

    it('ne révèle pas si un numéro a un compte', async () => {
      const { body } = await send('post', '/me/fleet/members', owner)
        .send({ phone: '+2290190000001', permissions: ['CALENDAR'] })
        .expect(201);
      expect(body).toMatchObject({ status: 'INVITED', name: null });
    });
  });

  describe('actions groupées', () => {
    const importCsv = (content: string): Promise<Response> =>
      send('post', '/me/fleet/vehicles/import', owner).attach(
        'file',
        Buffer.from(content),
        'parc.csv',
      );

    it('importe les lignes valables en brouillon et explique les autres', async () => {
      const plate = uniquePlate();
      const { body } = await importCsv(
        `Marque;Modèle;Année;Immatriculation\nKia;Rio;2021;${plate}\nKia;Rio;hier;${uniquePlate()}\nKia;Rio;2021;${plate}`,
      );
      expect(body.created).toEqual([{ line: 2, vehicleId: expect.any(String) }]);
      expect(body.rejected.map((row: { line: number }) => row.line)).toEqual([3, 4]);
      const { body: created } = await ownerVehicle(
        ctx,
        owner,
        body.created[0].vehicleId as string,
      ).expect(200);
      expect(created.status).toBe('DRAFT');
    });

    it('refuse un fichier sans les colonnes obligatoires', async () => {
      const response = await importCsv('Marque\nKia');
      expect(response.status).toBe(422);
      expect(response.body.code).toBe('IMPORT_COLUMNS_MISSING');
    });

    it('change le prix et bloque des dates sur plusieurs véhicules, sans tout annuler', async () => {
      const foreign = '00000000-0000-4000-8000-000000000000';
      const vehicleIds = [vehicleId, foreign];
      const { body } = await send('post', '/me/fleet/pricing', owner)
        .send({ vehicleIds, pricing: { dailyPrice: 42_000 } })
        .expect(200);
      expect(body.updated).toEqual([vehicleId]);
      expect(body.refused).toEqual([expect.objectContaining({ vehicleId: foreign })]);
      const { body: blocked } = await send('post', '/me/fleet/blocks', owner)
        .send({ vehicleIds: [vehicleId], block: { startAt: isoIn(3), endAt: isoIn(4) } })
        .expect(200);
      expect(blocked.updated).toEqual([vehicleId]);
    });
  });
});
