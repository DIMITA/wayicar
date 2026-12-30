import { grantRole, RegisteredAccount } from './support/accounts';
import { decide, staff, subjects } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import {
  acceptAllDocuments,
  approve,
  asUser,
  completeVehicle,
  createVehicle,
  ownerVehicle,
  publishedVehicle,
  submit,
  verifiedOwner,
} from './support/vehicles';

describe('MFC-03G Publication, validation et modération', () => {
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

  const decision = (
    actor: RegisteredAccount,
    vehicleId: string,
    action: string,
    body: Record<string, unknown> = {},
  ) => ctx.http().post(`/admin/vehicles/${vehicleId}/${action}`).set(asUser(actor)).send(body);

  const pendingVehicle = async () => {
    const id = await completeVehicle(ctx, owner);
    await submit(ctx, owner, id).expect(200);
    return id;
  };

  describe('file de revue', () => {
    it('liste les annonces en validation, de la plus ancienne à la plus récente', async () => {
      const first = await pendingVehicle();
      const second = await pendingVehicle();
      const { body } = await ctx.http().get('/admin/vehicles').set(asUser(admin)).expect(200);
      expect(body.map((v: { id: string }) => v.id)).toEqual([first, second]);
      expect(body[0]).toMatchObject({ status: 'PENDING_REVIEW', owner: { id: owner.id } });
    });

    it('donne au modérateur le dossier complet : documents, photos, contrôles, historique', async () => {
      const id = await pendingVehicle();
      const { body } = await ctx.http().get(`/admin/vehicles/${id}`).set(asUser(admin)).expect(200);
      expect(body).toMatchObject({
        id,
        status: 'PENDING_REVIEW',
        owner: { id: owner.id, kycStatus: 'VERIFIED' },
        anomalies: [],
        readiness: { ready: false, documents: { inReview: ['REGISTRATION', 'INSURANCE'] } },
      });
      expect(body.documents[0].files[0].url).toMatch(/^\/admin\/vehicles\/documents\/.+\/FRONT$/);
      expect(body.photos).toHaveLength(5);
      expect(body.history.map((e: { action: string }) => e.action)).toContain('SUBMIT');
    });

    it('signale des coordonnées dans la description', async () => {
      const { id } = await createVehicle(ctx, owner, {
        description: 'Très belle voiture, appelez le 01 97 12 34 56 pour négocier hors appli.',
      });
      const { body } = await ctx.http().get(`/admin/vehicles/${id}`).set(asUser(admin)).expect(200);
      expect(body.anomalies).toContain('CONTACT_DETAILS_IN_DESCRIPTION');
    });
  });

  describe('critères d’acceptation', () => {
    it('une annonce conforme est publiée après validation', async () => {
      const id = await pendingVehicle();
      await acceptAllDocuments(ctx, admin, id);
      const { body } = await approve(ctx, admin, id).expect(200);
      expect(body.status).toBe('PUBLISHED');
      expect(body.publishedAt).not.toBeNull();
      const publicView = await ctx.http().get(`/vehicles/${id}`).expect(200);
      expect(publicView.body.photos).toHaveLength(5);
      expect(publicView.body).not.toHaveProperty('plateNumber');
      expect(publicView.body.location).toEqual({
        countryCode: 'BJ',
        city: 'Cotonou',
        locationLabel: 'Fidjrossè',
        timezone: 'Africa/Porto-Novo',
        approximate: { latitude: 6.35, longitude: 2.38 },
      });
      // Sans choix du propriétaire : la politique par défaut, avec ses paliers.
      expect(publicView.body.cancellation).toEqual({
        policy: 'MODERATE',
        tiers: [
          { minHoursBeforeStart: 120, refundPercent: 100 },
          { minHoursBeforeStart: 24, refundPercent: 50 },
        ],
      });
    });

    it('une annonce incomplète reste bloquée', async () => {
      const { id } = await createVehicle(ctx, owner);
      expect((await submit(ctx, owner, id).expect(422)).body.code).toBe('VEHICLE_INCOMPLETE');
      expect((await approve(ctx, admin, id).expect(409)).body.code).toBe(
        'VEHICLE_TRANSITION_FORBIDDEN',
      );
      await ctx.http().get(`/vehicles/${id}`).expect(404);
    });

    it('le KYC du propriétaire doit rester valide pour publier', async () => {
      const id = await pendingVehicle();
      await acceptAllDocuments(ctx, admin, id);
      await decide(ctx, admin, owner.id, 'suspend', { comment: 'Contrôle en cours' });
      const { body } = await approve(ctx, admin, id).expect(422);
      expect(body).toMatchObject({
        code: 'VEHICLE_NOT_COMPLIANT',
        details: { ownerVerified: false },
      });
    });

    it('chaque décision est historisée et journalisée', async () => {
      const id = await pendingVehicle();
      await decision(admin, id, 'request-changes', {
        reason: 'PHOTOS_NON_COMPLIANT',
        message: 'Ajoutez une photo de l’habitacle arrière.',
      }).expect(200);
      const { body } = await ctx
        .http()
        .get(`/admin/vehicles/${id}/history`)
        .set(asUser(admin))
        .expect(200);
      expect(body.at(-1)).toMatchObject({
        action: 'REQUEST_CHANGES',
        actorId: admin.id,
        fromStatus: 'PENDING_REVIEW',
        toStatus: 'CHANGES_REQUESTED',
        reason: 'PHOTOS_NON_COMPLIANT',
        comment: 'Ajoutez une photo de l’habitacle arrière.',
      });
      const [{ count }] = await ctx.dataSource.query(
        `SELECT count(*)::int AS count FROM security_events WHERE type = 'VEHICLE_MODERATED' AND "actorId" = $1`,
        [admin.id],
      );
      expect(count).toBe(1);
    });

    it('le propriétaire reçoit une notification à chaque changement de statut', async () => {
      const id = await pendingVehicle();
      await acceptAllDocuments(ctx, admin, id);
      await approve(ctx, admin, id).expect(200);
      await decision(admin, id, 'suspend', {
        reason: 'CONFIRMED_REPORT',
        message: 'Signalement confirmé.',
      }).expect(200);
      await decision(admin, id, 'reinstate').expect(200);
      await decision(admin, id, 'unpublish', {
        reason: 'MISLEADING_INFORMATION',
        message: 'Le kilométrage annoncé est faux.',
      }).expect(200);
      expect(subjects(ctx, owner)).toEqual(
        expect.arrayContaining([
          'Annonce soumise',
          'Annonce publiée',
          'Annonce suspendue',
          'Annonce rétablie',
          'Annonce dépubliée',
        ]),
      );
    });
  });

  describe('corrections et refus', () => {
    it('demande des corrections, puis accepte la nouvelle soumission', async () => {
      const id = await pendingVehicle();
      await decision(admin, id, 'request-changes', {
        reason: 'MISLEADING_INFORMATION',
        message: 'Précisez la couleur exacte.',
      }).expect(200);
      const { body: vehicle } = await ownerVehicle(ctx, owner, id);
      expect(vehicle).toMatchObject({
        status: 'CHANGES_REQUESTED',
        decision: {
          code: 'MISLEADING_INFORMATION',
          message: 'Certaines informations de l’annonce sont inexactes.',
          comment: 'Précisez la couleur exacte.',
        },
      });
      expect(subjects(ctx, owner)).toContain('Corrections demandées sur votre annonce');
      await ctx
        .http()
        .patch(`/me/vehicles/${id}`)
        .set(asUser(owner))
        .send({ color: 'Gris métallisé' })
        .expect(200);
      const { body } = await submit(ctx, owner, id).expect(200);
      expect(body).toMatchObject({ status: 'PENDING_REVIEW', decision: null });
    });

    it('refuse une annonce avec motif', async () => {
      const id = await pendingVehicle();
      const { body } = await decision(admin, id, 'reject', {
        reason: 'TERMS_VIOLATION',
        message: 'Véhicule utilitaire non accepté.',
      }).expect(200);
      expect(body.status).toBe('REJECTED');
      expect(subjects(ctx, owner)).toContain('Annonce refusée');
    });

    it('exige un motif connu pour toute décision', async () => {
      const id = await pendingVehicle();
      await decision(admin, id, 'reject', { reason: 'BOF', message: 'Non.' }).expect(400);
    });
  });

  describe('permissions (MFC-03 §9, MFC-03G §9)', () => {
    it('le support suspend mais ne publie ni ne refuse', async () => {
      const support = await staff(ctx, 'SUPPORT');
      const pending = await pendingVehicle();
      await decision(support, pending, 'approve').expect(403);
      await decision(support, pending, 'reject', {
        reason: 'TERMS_VIOLATION',
        message: 'Non conforme.',
      }).expect(403);

      const published = await publishedVehicle(ctx, owner, admin);
      const { body } = await decision(support, published, 'suspend', {
        reason: 'CONFIRMED_REPORT',
        message: 'Signalement en cours.',
      }).expect(200);
      expect(body.status).toBe('SUSPENDED');
      await decision(support, published, 'reinstate').expect(403);
    });

    it('un propriétaire n’accède pas au back-office', async () => {
      await ctx.http().get('/admin/vehicles').set(asUser(owner)).expect(403);
    });

    it('personne ne modère son propre véhicule', async () => {
      const adminOwner = await verifiedOwner(ctx, await staff(ctx, 'ADMIN'));
      await grantRole(ctx.dataSource, adminOwner.id, 'ADMIN');
      const id = await completeVehicle(ctx, adminOwner);
      await submit(ctx, adminOwner, id).expect(200);
      const { body } = await approve(ctx, adminOwner, id).expect(403);
      expect(body.code).toBe('VEHICLE_SELF_REVIEW_FORBIDDEN');
    });
  });
});
