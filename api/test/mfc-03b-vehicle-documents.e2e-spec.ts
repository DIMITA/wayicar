import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { RegisteredAccount } from './support/accounts';
import { staff, subjects } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import {
  acceptAllDocuments,
  approve,
  asUser,
  completeVehicle,
  createVehicle,
  insurance,
  ownerVehicle,
  publishedVehicle,
  REGISTRATION,
  submit,
  uploadDocument,
  uploadPhoto,
  setPricing,
  verifiedOwner,
} from './support/vehicles';

const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

describe('MFC-03B Gestion des documents du véhicule', () => {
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

  const documents = async (vehicleId: string) =>
    (await ctx.http().get(`/me/vehicles/${vehicleId}/documents`).set(asUser(owner)).expect(200))
      .body as { id: string; type: string; status: string; validity: string }[];

  const adminAction = (documentId: string, action: string, body: object = {}) =>
    ctx
      .http()
      .post(`/admin/vehicles/documents/${documentId}/${action}`)
      .set(asUser(admin))
      .send(body);

  describe('dépôt', () => {
    it('enregistre la carte grise en analyse et prévient le propriétaire', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await uploadDocument(ctx, owner, id, REGISTRATION).expect(201);
      expect(body).toMatchObject({
        type: 'REGISTRATION',
        status: 'IN_REVIEW',
        validity: 'IN_REVIEW',
        holderName: 'Awa Koné',
        sides: ['FRONT'],
      });
      expect(subjects(ctx, owner)).toContain('Document reçu');
    });

    it('stocke les documents chiffrés et les sert au propriétaire', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await uploadDocument(ctx, owner, id, REGISTRATION).expect(201);
      const [{ frontKey }] = await ctx.dataSource.query(
        `SELECT "frontKey" FROM vehicle_documents WHERE id = $1`,
        [body.id],
      );
      const raw = await readFile(join(process.env.PRIVATE_STORAGE_DIR!, frontKey));
      expect(raw.subarray(0, 5).toString()).not.toBe('%PDF-');

      const file = await ctx
        .http()
        .get(`/me/vehicles/${id}/documents/${body.id}/FRONT`)
        .set(asUser(owner))
        .expect(200);
      expect(file.headers['content-type']).toBe('application/pdf');
      expect(file.headers['content-disposition']).toContain('attachment');
    });

    it('refuse un document expiré', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await uploadDocument(ctx, owner, id, {
        type: 'INSURANCE',
        expiryDate: daysFromNow(-1),
      }).expect(422);
      expect(body.code).toBe('DOCUMENT_EXPIRED');
    });

    it('refuse des dates incohérentes', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await uploadDocument(ctx, owner, id, {
        type: 'INSURANCE',
        issueDate: daysFromNow(30),
        expiryDate: daysFromNow(20),
      }).expect(422);
      expect(body.code).toBe('DOCUMENT_DATES_INVALID');
    });

    it('exige la date d’expiration de l’assurance et le titulaire de la carte grise', async () => {
      const { id } = await createVehicle(ctx, owner);
      expect(
        (await uploadDocument(ctx, owner, id, { type: 'INSURANCE' }).expect(422)).body.code,
      ).toBe('DOCUMENT_EXPIRY_REQUIRED');
      expect(
        (await uploadDocument(ctx, owner, id, { type: 'REGISTRATION' }).expect(422)).body.code,
      ).toBe('HOLDER_NAME_REQUIRED');
    });

    it('refuse un format non accepté', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body } = await uploadDocument(
        ctx,
        owner,
        id,
        REGISTRATION,
        Buffer.from('GIF89a…'),
      ).expect(415);
      expect(body.code).toBe('FILE_TYPE_UNSUPPORTED');
    });
  });

  describe('critères d’acceptation', () => {
    it('un véhicule ne peut être publié sans les documents obligatoires', async () => {
      const { id } = await createVehicle(ctx, owner);
      await setPricing(ctx, owner, id).expect(200);
      for (let i = 0; i < 5; i += 1) await uploadPhoto(ctx, owner, id).expect(201);
      await uploadDocument(ctx, owner, id, REGISTRATION).expect(201);
      const { body } = await submit(ctx, owner, id).expect(422);
      expect(body.details.documents.missing).toEqual(['INSURANCE']);
    });

    it('un document encore en analyse bloque la publication', async () => {
      const id = await completeVehicle(ctx, owner);
      await submit(ctx, owner, id).expect(200);
      const { body } = await approve(ctx, admin, id).expect(422);
      expect(body).toMatchObject({
        code: 'VEHICLE_NOT_COMPLIANT',
        details: { documents: { inReview: ['REGISTRATION', 'INSURANCE'] } },
      });
    });

    it('les documents refusés ne permettent pas la publication', async () => {
      const id = await completeVehicle(ctx, owner);
      const insuranceDoc = (await documents(id)).find((doc) => doc.type === 'INSURANCE')!;
      const rejected = await adminAction(insuranceDoc.id, 'reject', {
        reason: 'UNREADABLE',
        message: 'La photo est floue.',
      }).expect(200);
      expect(rejected.body).toMatchObject({ status: 'REJECTED', validity: 'REJECTED' });
      expect(subjects(ctx, owner)).toContain('Document refusé');
      const { body } = await submit(ctx, owner, id).expect(422);
      expect(body.details.documents.rejected).toEqual(['INSURANCE']);
    });

    it('le remplacement d’un document conserve l’historique', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      const renewal = await uploadDocument(ctx, owner, id, {
        type: 'INSURANCE',
        expiryDate: daysFromNow(700),
      }).expect(201);
      // La version validée reste en vigueur pendant l'analyse : l'annonce reste en ligne.
      expect((await ownerVehicle(ctx, owner, id)).body.status).toBe('PUBLISHED');
      await adminAction(renewal.body.id, 'accept').expect(200);

      const insuranceVersions = (await documents(id)).filter((doc) => doc.type === 'INSURANCE');
      expect(insuranceVersions.map((doc) => doc.status)).toEqual(['ACCEPTED', 'REPLACED']);
      const history = await ctx
        .http()
        .get(`/me/vehicles/${id}/history`)
        .set(asUser(owner))
        .expect(200);
      expect(history.body.map((e: { action: string }) => e.action)).toEqual(
        expect.arrayContaining(['DOCUMENT_UPLOADED', 'DOCUMENT_ACCEPTED']),
      );
    });

    it('une alerte est envoyée avant l’expiration d’un document', async () => {
      const id = await completeVehicle(ctx, owner);
      await ctx.dataSource.query(
        `UPDATE vehicle_documents SET "expiryDate" = $2 WHERE "vehicleId" = $1 AND type = 'INSURANCE'`,
        [id, daysFromNow(10)],
      );
      await acceptAllDocuments(ctx, admin, id);
      const run = await ctx
        .http()
        .post('/admin/vehicles/maintenance/expiry')
        .set(asUser(admin))
        .expect(200);
      expect(run.body).toEqual({ reminded: 1, suspended: 0 });
      expect(subjects(ctx, owner)).toContain('Document bientôt expiré');
      expect((await documents(id)).find((doc) => doc.type === 'INSURANCE')!.validity).toBe(
        'TO_RENEW',
      );

      const again = await ctx
        .http()
        .post('/admin/vehicles/maintenance/expiry')
        .set(asUser(admin))
        .expect(200);
      expect(again.body.reminded).toBe(0);
    });
  });

  describe('expiration (MFC-03B §7)', () => {
    it('un document expiré suspend la publication, son renouvellement la rétablit', async () => {
      const id = await publishedVehicle(ctx, owner, admin);
      await ctx.dataSource.query(
        `UPDATE vehicle_documents SET "expiryDate" = $2 WHERE "vehicleId" = $1 AND type = 'INSURANCE'`,
        [id, daysFromNow(-1)],
      );
      // Indisponible dès la lecture, avant même le passage de la tâche.
      const quote = await ctx
        .http()
        .get(`/vehicles/${id}/quote`)
        .query({ startAt: `${daysFromNow(3)}T09:00:00Z`, endAt: `${daysFromNow(5)}T09:00:00Z` })
        .expect(200);
      expect(quote.body).toMatchObject({
        available: false,
        unavailableReasons: ['DOCUMENTS_EXPIRED'],
      });

      const run = await ctx
        .http()
        .post('/admin/vehicles/maintenance/expiry')
        .set(asUser(admin))
        .expect(200);
      expect(run.body.suspended).toBe(1);
      const suspended = (await ownerVehicle(ctx, owner, id)).body;
      expect(suspended).toMatchObject({
        status: 'SUSPENDED',
        decision: { code: 'DOCUMENTS_EXPIRED' },
      });
      expect(subjects(ctx, owner)).toContain('Annonce suspendue');

      const renewal = await uploadDocument(ctx, owner, id, insurance()).expect(201);
      await adminAction(renewal.body.id, 'accept').expect(200);
      expect((await ownerVehicle(ctx, owner, id)).body.status).toBe('PUBLISHED');
      expect(subjects(ctx, owner)).toContain('Annonce rétablie');
    });
  });

  describe('titulaire et mandat (MFC-02E)', () => {
    it('exige un mandat quand la carte grise est à un autre nom', async () => {
      const { id } = await createVehicle(ctx, owner);
      await uploadDocument(ctx, owner, id, { ...REGISTRATION, holderName: 'Jean Dossou' }).expect(
        201,
      );
      const vehicle = (await ownerVehicle(ctx, owner, id)).body;
      expect(vehicle.requiredDocuments.map((doc: { type: string }) => doc.type)).toEqual([
        'REGISTRATION',
        'INSURANCE',
        'MANDATE',
      ]);
      const detail = await ctx.http().get(`/admin/vehicles/${id}`).set(asUser(admin)).expect(200);
      expect(detail.body.anomalies).toContain('HOLDER_NAME_MISMATCH');
    });
  });

  describe('permissions (MFC-03B §10)', () => {
    it('le support demande un remplacement mais ne valide pas', async () => {
      const support = await staff(ctx, 'SUPPORT');
      const { id } = await createVehicle(ctx, owner);
      const { body: doc } = await uploadDocument(ctx, owner, id, REGISTRATION).expect(201);
      await ctx
        .http()
        .post(`/admin/vehicles/documents/${doc.id}/accept`)
        .set(asUser(support))
        .expect(403);
      const { body } = await ctx
        .http()
        .post(`/admin/vehicles/documents/${doc.id}/request-replacement`)
        .set(asUser(support))
        .send({ message: 'Le verso manque.' })
        .expect(200);
      expect(body.replacementRequestedAt).not.toBeNull();
      expect(subjects(ctx, owner)).toContain('Document à remplacer');
    });

    it('chaque consultation d’un document par l’équipe est journalisée', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body: doc } = await uploadDocument(ctx, owner, id, REGISTRATION).expect(201);
      await ctx
        .http()
        .get(`/admin/vehicles/documents/${doc.id}/FRONT`)
        .set(asUser(admin))
        .expect(200);
      const [{ count }] = await ctx.dataSource.query(
        `SELECT count(*)::int AS count FROM security_events WHERE type = 'VEHICLE_DOCUMENT_VIEWED' AND "actorId" = $1`,
        [admin.id],
      );
      expect(count).toBe(1);
    });

    it('le propriétaire retire une version en analyse, pas une version validée', async () => {
      const id = await completeVehicle(ctx, owner);
      const registration = (await documents(id)).find((doc) => doc.type === 'REGISTRATION')!;
      await adminAction(registration.id, 'accept').expect(200);
      const locked = await ctx
        .http()
        .delete(`/me/vehicles/${id}/documents/${registration.id}`)
        .set(asUser(owner))
        .expect(409);
      expect(locked.body.code).toBe('VEHICLE_DOCUMENT_LOCKED');

      const pending = (await documents(id)).find((doc) => doc.type === 'INSURANCE')!;
      await ctx
        .http()
        .delete(`/me/vehicles/${id}/documents/${pending.id}`)
        .set(asUser(owner))
        .expect(204);
    });

    it('un document déjà traité ne peut pas l’être de nouveau', async () => {
      const { id } = await createVehicle(ctx, owner);
      const { body: doc } = await uploadDocument(ctx, owner, id, REGISTRATION).expect(201);
      await adminAction(doc.id, 'accept').expect(200);
      expect((await adminAction(doc.id, 'accept').expect(409)).body.code).toBe(
        'VEHICLE_DOCUMENT_ALREADY_REVIEWED',
      );
    });
  });
});
