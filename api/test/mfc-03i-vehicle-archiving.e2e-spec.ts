import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { VehicleBookings } from '../src/modules/vehicles/vehicle-bookings.port';
import { RegisteredAccount } from './support/accounts';
import { FakeBookings } from './support/fake-bookings';
import { staff, subjects } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import {
  asUser,
  createVehicle,
  historyActions,
  isoIn,
  publishedVehicle,
  verifiedOwner,
} from './support/vehicles';

describe('MFC-03I Archivage, suppression et historique des véhicules', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  const fake = new FakeBookings();

  beforeAll(async () => {
    ctx = await createTestApp((builder) =>
      builder.overrideProvider(VehicleBookings).useValue(fake),
    );
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    fake.reset();
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
  });
  afterAll(() => ctx.app.close());

  const ownerAction = (vehicleId: string, verb: 'archive' | 'restore' | 'pause' | 'resume') =>
    ctx.http().post(`/me/vehicles/${vehicleId}/${verb}`).set(asUser(owner));
  const softDelete = (vehicleId: string) =>
    ctx.http().delete(`/me/vehicles/${vehicleId}`).set(asUser(owner));
  const purge = (vehicleId: string, actor = admin) =>
    ctx.http().delete(`/admin/vehicles/${vehicleId}`).set(asUser(actor));

  describe('critères d’acceptation', () => {
    it('un véhicule archivé n’apparaît plus au catalogue', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      await ctx.http().get(`/vehicles/${id}`).expect(200);
      const { body } = await ownerAction(id, 'archive').expect(200);
      expect(body.status).toBe('ARCHIVED');
      expect(body.archivedAt).not.toBeNull();
      await ctx.http().get(`/vehicles/${id}`).expect(404);
      expect(subjects(ctx, owner)).toContain('Véhicule archivé');
    });

    it('un véhicule avec réservation active ne peut être ni archivé ni supprimé', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      fake.add(id, owner.id, new Date(isoIn(2)), new Date(isoIn(4)));
      expect((await ownerAction(id, 'archive').expect(409)).body.code).toBe(
        'VEHICLE_HAS_ACTIVE_BOOKINGS',
      );
      expect((await softDelete(id).expect(409)).body.code).toBe('VEHICLE_HAS_ACTIVE_BOOKINGS');
      expect((await purge(id).expect(409)).body.code).toBe('VEHICLE_HAS_ACTIVE_BOOKINGS');
    });

    it('l’historique reste consultable selon les droits d’accès', async () => {
      const { id } = await createVehicle(ctx, owner);
      const other = await verifiedOwner(ctx, admin);
      const support = await staff(ctx, 'SUPPORT');
      await ctx.http().get(`/me/vehicles/${id}/history`).set(asUser(owner)).expect(200);
      await ctx.http().get(`/me/vehicles/${id}/history`).set(asUser(other)).expect(404);
      await ctx.http().get(`/admin/vehicles/${id}/history`).set(asUser(support)).expect(200);
    });

    it('chaque archivage, suppression et restauration est journalisé', async () => {
      const { id } = await createVehicle(ctx, owner);
      await ownerAction(id, 'archive').expect(200);
      await ownerAction(id, 'restore').expect(200);
      await softDelete(id).expect(204);
      expect(await historyActions(ctx, owner, id)).toEqual([
        'CREATED',
        'ARCHIVE',
        'RESTORE',
        'DELETE',
      ]);
    });
  });

  describe('mise en pause par le propriétaire (WF-07)', () => {
    it('retire l’annonce du catalogue puis la remet en ligne sans nouvelle validation', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      const { body: paused } = await ownerAction(id, 'pause').expect(200);
      expect(paused.status).toBe('PAUSED');
      await ctx.http().get(`/vehicles/${id}`).expect(404);

      const { body: resumed } = await ownerAction(id, 'resume').expect(200);
      expect(resumed.status).toBe('PUBLISHED');
      await ctx.http().get(`/vehicles/${id}`).expect(200);
      expect(subjects(ctx, owner)).toEqual(
        expect.arrayContaining(['Annonce en pause', 'Annonce remise en ligne']),
      );
      expect(await historyActions(ctx, owner, id)).toEqual(
        expect.arrayContaining(['PAUSE', 'RESUME']),
      );
    });

    it('laisse intactes les réservations déjà prises', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      fake.add(id, owner.id, new Date(isoIn(2)), new Date(isoIn(4)));
      await ownerAction(id, 'pause').expect(200);
    });

    it('refuse la remise en ligne d’une annonce qui n’est plus conforme', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      await ownerAction(id, 'pause').expect(200);
      await ctx.dataSource.query(`UPDATE vehicles SET "depositAmount" = 0 WHERE id = $1`, [id]);
      const { body } = await ownerAction(id, 'resume').expect(422);
      expect(body.code).toBe('VEHICLE_INCOMPLETE');
      expect(body.details.missingFields).toEqual(['depositAmount']);
    });

    it('ne met en pause qu’une annonce en ligne', async () => {
      const { id } = await createVehicle(ctx, owner);
      expect((await ownerAction(id, 'pause').expect(409)).body.code).toBe(
        'VEHICLE_TRANSITION_FORBIDDEN',
      );
    });
  });

  describe('suppression logique et restauration', () => {
    it('la suppression masque le véhicule ; la restauration conserve son identifiant', async () => {
      const { id } = await createVehicle(ctx, owner);
      await softDelete(id).expect(204);
      const list = await ctx.http().get('/me/vehicles').set(asUser(owner)).expect(200);
      expect(list.body).toEqual([]);
      expect(subjects(ctx, owner)).toContain('Demande de suppression enregistrée');

      const { body } = await ownerAction(id, 'restore').expect(200);
      expect(body).toMatchObject({ id, status: 'DRAFT', deletedAt: null });
    });

    it('refuse la restauration si l’immatriculation a été reprise entre-temps', async () => {
      const { id } = await createVehicle(ctx, owner, { plateNumber: 'RB 0001 AA' });
      await ownerAction(id, 'archive').expect(200);
      const buyer = await verifiedOwner(ctx, admin);
      await createVehicle(ctx, buyer, { plateNumber: 'RB 0001 AA' });
      expect((await ownerAction(id, 'restore').expect(409)).body.code).toBe('PLATE_ALREADY_USED');
    });

    it('refuse l’archivage pendant une décision administrative', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      await ctx
        .http()
        .post(`/admin/vehicles/${id}/suspend`)
        .set(asUser(admin))
        .send({ reason: 'CONFIRMED_REPORT', message: 'Enquête en cours.' })
        .expect(200);
      expect((await ownerAction(id, 'archive').expect(409)).body.code).toBe(
        'VEHICLE_ADMIN_DECISION_PENDING',
      );
    });
  });

  describe('suppression définitive (administrateur)', () => {
    it('efface le véhicule et ses fichiers mais conserve l’historique', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      const [{ storageKey }] = await ctx.dataSource.query(
        `SELECT "storageKey" FROM vehicle_photos WHERE "vehicleId" = $1 LIMIT 1`,
        [id],
      );
      await ownerAction(id, 'archive').expect(200);
      await purge(id).expect(204);

      await ctx.http().get(`/me/vehicles/${id}`).set(asUser(owner)).expect(404);
      await expect(access(join(process.env.STORAGE_DIR!, storageKey))).rejects.toThrow();
      const history = await ctx
        .http()
        .get(`/admin/vehicles/${id}/history`)
        .set(asUser(admin))
        .expect(200);
      expect(history.body.at(-1)).toMatchObject({ action: 'PURGED', actorId: admin.id });
      await ctx.http().get(`/me/vehicles/${id}/history`).set(asUser(owner)).expect(404);
      const [{ count }] = await ctx.dataSource.query(
        `SELECT count(*)::int AS count FROM security_events WHERE type = 'VEHICLE_PURGED'`,
      );
      expect(count).toBe(1);
      expect(subjects(ctx, owner)).toContain('Suppression effectuée');
    });

    it('exige un véhicule archivé ou supprimé', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      expect((await purge(id).expect(409)).body.code).toBe('VEHICLE_TRANSITION_FORBIDDEN');
    });

    it('respecte la durée de conservation quand des locations ont eu lieu', async () => {
      const { id } = await createVehicle(ctx, owner);
      fake.pastRentals.add(id);
      await softDelete(id).expect(204);
      const { body } = await purge(id).expect(409);
      expect(body.code).toBe('VEHICLE_RETENTION_REQUIRED');
      expect(body.details.retainUntil).toBeDefined();
    });

    it('est réservée à l’administrateur', async () => {
      const support = await staff(ctx, 'SUPPORT');
      const { id } = await createVehicle(ctx, owner);
      await softDelete(id).expect(204);
      await purge(id, support).expect(403);
    });
  });
});
