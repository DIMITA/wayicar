import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bearer, registerAccount, RegisteredAccount } from './support/accounts';
import {
  decide,
  kycFileId,
  myKyc,
  staff,
  subjects,
  submittedDriver,
  uploadIdentity,
  uploadLicence,
  uploadSelfie,
} from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

describe('MFC-02G Gestion des statuts KYC et back-office de revue', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let driver: RegisteredAccount;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    admin = await staff(ctx, 'ADMIN');
    driver = await submittedDriver(ctx);
  });
  afterAll(() => ctx.app.close());

  const asAdmin = () => bearer(admin.accessToken);

  describe('file de revue', () => {
    it('liste les dossiers en attente de décision, du plus ancien au plus récent', async () => {
      const second = await submittedDriver(ctx);
      const { body } = await ctx.http().get('/admin/kyc/files').set(asAdmin()).expect(200);
      expect(body.map((file: { userId: string }) => file.userId)).toEqual([driver.id, second.id]);
      expect(body[0]).toMatchObject({
        status: 'MANUAL_REVIEW',
        firstName: 'Awa',
        anomalies: [],
        overdue: false,
      });
    });

    it('filtre par statut', async () => {
      const { body } = await ctx
        .http()
        .get('/admin/kyc/files?status=VERIFIED')
        .set(asAdmin())
        .expect(200);
      expect(body).toEqual([]);
    });

    it('donne le détail du dossier, ses documents et son historique', async () => {
      const fileId = await kycFileId(ctx, driver.id);
      const { body } = await ctx
        .http()
        .get(`/admin/kyc/files/${fileId}`)
        .set(asAdmin())
        .expect(200);
      expect(body).toMatchObject({
        id: fileId,
        status: 'MANUAL_REVIEW',
        user: { id: driver.id, lastName: 'Koné' },
      });
      expect(body.documents).toHaveLength(3);
      expect(body.documents[0].images[0]).toMatchObject({ side: 'FRONT' });
      expect(body.history.map((entry: { toStatus: string }) => entry.toStatus)).toEqual([
        'IN_PROGRESS',
        'MANUAL_REVIEW',
      ]);
    });

    it('sert une pièce déchiffrée au relecteur et trace l’accès', async () => {
      const support = await staff(ctx, 'SUPPORT');
      const fileId = await kycFileId(ctx, driver.id);
      const { body: detail } = await ctx
        .http()
        .get(`/admin/kyc/files/${fileId}`)
        .set(bearer(support.accessToken))
        .expect(200);
      const image = detail.documents[0].images[0];
      const response = await ctx.http().get(image.url).set(bearer(support.accessToken)).expect(200);
      expect(response.headers['content-type']).toBe('image/jpeg');
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.body.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));

      const [{ count }] = await ctx.dataSource.query(
        `SELECT count(*)::int AS count FROM security_events WHERE type = 'KYC_DOCUMENT_VIEWED' AND "actorId" = $1`,
        [support.id],
      );
      expect(count).toBe(1);
    });

    it('stocke les pièces chiffrées sur disque', async () => {
      const [{ frontKey }] = await ctx.dataSource.query(
        `SELECT "frontKey" FROM kyc_documents WHERE "userId" = $1 AND type = 'IDENTITY'`,
        [driver.id],
      );
      const raw = await readFile(join(process.env.PRIVATE_STORAGE_DIR!, frontKey));
      expect(raw.subarray(0, 3)).not.toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    });
  });

  describe('permissions (MFC-02 §8)', () => {
    it('interdit le back-office à un utilisateur', async () => {
      await ctx.http().get('/admin/kyc/files').set(bearer(driver.accessToken)).expect(403);
      const fileId = await kycFileId(ctx, driver.id);
      await ctx
        .http()
        .post(`/admin/kyc/files/${fileId}/approve`)
        .set(bearer(driver.accessToken))
        .send({ comment: 'Je me valide' })
        .expect(403);
    });

    it('interdit au support de valider ou refuser', async () => {
      const support = await staff(ctx, 'SUPPORT');
      await decide(ctx, support, driver.id, 'approve', { comment: 'OK' }, 403);
      await decide(
        ctx,
        support,
        driver.id,
        'reject',
        { reason: 'DOCUMENT_UNREADABLE', comment: 'Flou' },
        403,
      );
    });

    it('interdit à un administrateur de décider de son propre dossier', async () => {
      await uploadIdentity(ctx, admin).expect(201);
      await uploadLicence(ctx, admin).expect(201);
      await uploadSelfie(ctx, admin).expect(201);
      await ctx.http().post('/me/kyc/submit').set(asAdmin()).expect(200);
      const { body } = await decide(ctx, admin, admin.id, 'approve', { comment: 'Conforme' }, 403);
      expect(body.code).toBe('KYC_SELF_REVIEW_FORBIDDEN');
    });

    it('exige un motif pour toute décision manuelle (RG-KYC-05)', async () => {
      await decide(ctx, admin, driver.id, 'approve', {}, 400);
      await decide(ctx, admin, driver.id, 'reject', { reason: 'DOCUMENT_UNREADABLE' }, 400);
    });
  });

  describe('transitions (MFC-02G §6)', () => {
    it('Chaque transition respecte les règles métier', async () => {
      const fresh = await registerAccount(ctx);
      await uploadSelfie(ctx, fresh).expect(201);
      const fileId = await kycFileId(ctx, fresh.id);
      const { body } = await ctx
        .http()
        .post(`/admin/kyc/files/${fileId}/approve`)
        .set(asAdmin())
        .send({ comment: 'Conforme' })
        .expect(409);
      expect(body.code).toBe('KYC_TRANSITION_FORBIDDEN');
    });

    it('suspend, réactive puis révoque un KYC validé, avec notification', async () => {
      await decide(ctx, admin, driver.id, 'approve', { comment: 'Conforme' });
      await decide(ctx, admin, driver.id, 'suspend', { comment: 'Signalement en cours d’analyse' });
      expect((await myKyc(ctx, driver)).body.status).toBe('SUSPENDED');
      await decide(ctx, admin, driver.id, 'reactivate', { comment: 'Signalement infondé' });
      expect((await myKyc(ctx, driver)).body.status).toBe('VERIFIED');
      await decide(ctx, admin, driver.id, 'revoke', { comment: 'Usurpation confirmée' });

      const { body } = await myKyc(ctx, driver);
      expect(body).toMatchObject({ status: 'REVOKED', canSubmit: false });
      expect(body.gaps.toReplace).toEqual(['IDENTITY', 'DRIVING_LICENCE', 'SELFIE']);
      expect(subjects(ctx, driver)).toEqual(
        expect.arrayContaining([
          'Vérification d’identité suspendue',
          'Vérification d’identité réactivée',
          'Vérification d’identité retirée',
        ]),
      );
    });

    it("reporte la date de naissance de la pièce validée sur un profil qui n'en a pas", async () => {
      const me = () => ctx.http().get('/me').set(bearer(driver.accessToken)).expect(200);
      expect((await me()).body.birthDate).toBeNull();
      await decide(ctx, admin, driver.id, 'approve', { comment: 'Conforme' });
      expect((await me()).body.birthDate).toBe('1990-04-12');
    });

    it('conserve la date de naissance déjà saisie sur le profil', async () => {
      await ctx.dataSource.query(`UPDATE users SET "birthDate" = '1991-01-01' WHERE id = $1`, [
        driver.id,
      ]);
      await decide(ctx, admin, driver.id, 'approve', { comment: 'Conforme' });
      const { body } = await ctx.http().get('/me').set(bearer(driver.accessToken)).expect(200);
      expect(body.birthDate).toBe('1991-01-01');
    });

    it('Tout changement de statut est historisé avec date, heure et auteur', async () => {
      await decide(ctx, admin, driver.id, 'approve', { comment: 'Conforme' });
      const rows = await ctx.dataSource.query(
        `SELECT "fromStatus", "toStatus", "actorId", comment FROM kyc_status_history WHERE "userId" = $1 ORDER BY "occurredAt"`,
        [driver.id],
      );
      expect(rows).toEqual([
        { fromStatus: 'NOT_STARTED', toStatus: 'IN_PROGRESS', actorId: driver.id, comment: null },
        { fromStatus: 'IN_PROGRESS', toStatus: 'MANUAL_REVIEW', actorId: null, comment: null },
        {
          fromStatus: 'MANUAL_REVIEW',
          toStatus: 'VERIFIED',
          actorId: admin.id,
          comment: 'Conforme',
        },
      ]);
    });

    it("refuse toute modification de l'historique", async () => {
      await expect(
        ctx.dataSource.query(`UPDATE kyc_status_history SET comment = 'falsifié'`),
      ).rejects.toThrow(/ajout seul/);
      await expect(ctx.dataSource.query(`DELETE FROM kyc_status_history`)).rejects.toThrow(
        /ajout seul/,
      );
    });
  });

  describe('expiration (MFC-02G §5)', () => {
    beforeEach(async () => {
      await decide(ctx, admin, driver.id, 'approve', { comment: 'Conforme' });
    });

    it('relance avant expiration puis expire le dossier', async () => {
      const soon = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
      await ctx.dataSource.query(`UPDATE kyc_files SET "expiresOn" = $2 WHERE "userId" = $1`, [
        driver.id,
        soon,
      ]);
      const first = await ctx
        .http()
        .post('/admin/kyc/maintenance/expiry')
        .set(asAdmin())
        .expect(200);
      expect(first.body).toEqual({ expired: 0, reminded: 1 });
      expect(subjects(ctx, driver)).toContain('Document bientôt expiré');

      await ctx.dataSource.query(
        `UPDATE kyc_files SET "expiresOn" = '2026-01-01' WHERE "userId" = $1`,
        [driver.id],
      );
      const second = await ctx
        .http()
        .post('/admin/kyc/maintenance/expiry')
        .set(asAdmin())
        .expect(200);
      expect(second.body).toEqual({ expired: 1, reminded: 0 });
      expect(subjects(ctx, driver)).toContain('Documents expirés');
      const me = await ctx.http().get('/me').set(bearer(driver.accessToken)).expect(200);
      expect(me.body.kycStatus).toBe('EXPIRED');
    });

    it('permet le renouvellement d’un document expiré', async () => {
      await ctx.dataSource.query(
        `UPDATE kyc_files SET "expiresOn" = '2026-01-01' WHERE "userId" = $1`,
        [driver.id],
      );
      await ctx.dataSource.query(
        `UPDATE kyc_documents SET "expiryDate" = '2026-01-01' WHERE "userId" = $1 AND type = 'DRIVING_LICENCE' AND status = 'ACCEPTED'`,
        [driver.id],
      );
      const { body } = await myKyc(ctx, driver);
      expect(body).toMatchObject({ status: 'EXPIRED', gaps: { expired: ['DRIVING_LICENCE'] } });

      await uploadLicence(ctx, driver, { expiryDate: '2036-01-01' }).expect(201);
      const submitted = await ctx
        .http()
        .post('/me/kyc/submit')
        .set(bearer(driver.accessToken))
        .expect(200);
      expect(submitted.body.status).toBe('MANUAL_REVIEW');
    });
  });
});
