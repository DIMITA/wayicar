import { bearer, RegisteredAccount } from './support/accounts';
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

describe('MFC-02H Refus, recours et revalidation', () => {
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
    await decide(ctx, admin, driver.id, 'reject', {
      reason: 'IDENTITY_MISMATCH',
      comment: 'Date de naissance différente entre CNI et permis',
    });
  });
  afterAll(() => ctx.app.close());

  const appeal = (message = 'Mon permis porte une erreur de saisie, voici la bonne date.') =>
    ctx.http().post('/me/kyc/appeal').set(bearer(driver.accessToken)).send({ message });

  it('notifie le refus avec un motif lisible et la possibilité de recours', async () => {
    const { body } = await myKyc(ctx, driver);
    expect(body).toMatchObject({
      status: 'REJECTED',
      rejection: { code: 'IDENTITY_MISMATCH' },
      appeal: { allowed: true },
      canSubmit: false,
    });
    expect(body.appeal.deadline).toBeTruthy();
    expect(body.gaps.toReplace).toEqual(['IDENTITY', 'DRIVING_LICENCE', 'SELFIE']);
    expect(subjects(ctx, driver)).toContain('Vérification d’identité refusée');
  });

  it('Un utilisateur peut déposer un recours après un refus et il est historisé', async () => {
    const { body } = await appeal().expect(200);
    expect(body.status).toBe('APPEAL_PENDING');
    expect(subjects(ctx, driver)).toContain('Recours reçu');

    const [entry] = await ctx.dataSource.query(
      `SELECT "toStatus", comment, "actorId" FROM kyc_status_history WHERE "userId" = $1 ORDER BY "occurredAt" DESC LIMIT 1`,
      [driver.id],
    );
    expect(entry).toEqual({
      toStatus: 'APPEAL_PENDING',
      comment: 'Mon permis porte une erreur de saisie, voici la bonne date.',
      actorId: driver.id,
    });

    const { body: queue } = await ctx
      .http()
      .get('/admin/kyc/files')
      .set(bearer(admin.accessToken))
      .expect(200);
    expect(queue[0]).toMatchObject({ status: 'APPEAL_PENDING' });
  });

  it('Le statut est mis à jour automatiquement après décision du recours', async () => {
    await appeal().expect(200);
    await decide(ctx, admin, driver.id, 'approve', { comment: 'Erreur de saisie avérée' });
    expect((await myKyc(ctx, driver)).body.status).toBe('VERIFIED');
    expect(subjects(ctx, driver)).toContain('Recours accepté');
  });

  it('notifie le rejet du recours', async () => {
    await appeal().expect(200);
    await decide(ctx, admin, driver.id, 'reject', {
      reason: 'IDENTITY_MISMATCH',
      comment: 'Incohérence confirmée',
    });
    expect(subjects(ctx, driver)).toContain('Recours rejeté');
  });

  it('limite le nombre de recours', async () => {
    await appeal().expect(200);
    await decide(ctx, admin, driver.id, 'reject', {
      reason: 'IDENTITY_MISMATCH',
      comment: 'Incohérence confirmée',
    });
    const { body } = await appeal().expect(409);
    expect(body.code).toBe('KYC_APPEAL_LIMIT_REACHED');
  });

  it('exige un message de recours', async () => {
    await ctx.http().post('/me/kyc/appeal').set(bearer(driver.accessToken)).send({}).expect(400);
  });

  it('Les nouveaux documents déclenchent une nouvelle analyse', async () => {
    await uploadIdentity(ctx, driver).expect(201);
    await uploadLicence(ctx, driver).expect(201);
    await uploadSelfie(ctx, driver).expect(201);
    const { body } = await ctx
      .http()
      .post('/me/kyc/submit')
      .set(bearer(driver.accessToken))
      .expect(200);
    expect(body.status).toBe('MANUAL_REVIEW');
    expect(body.documents.map((doc: { status: string }) => doc.status)).toEqual([
      'IN_REVIEW',
      'IN_REVIEW',
      'IN_REVIEW',
    ]);
  });

  it('prononce un refus définitif sur clôture du dossier', async () => {
    await decide(ctx, admin, driver.id, 'close', { comment: 'Fraude documentaire avérée' });
    const { body } = await myKyc(ctx, driver);
    expect(body).toMatchObject({
      status: 'REJECTED_FINAL',
      canSubmit: false,
      appeal: { allowed: false },
    });
    const upload = await uploadSelfie(ctx, driver).expect(409);
    expect(upload.body.code).toBe('KYC_DOCUMENTS_LOCKED');
  });

  it('prononce un refus définitif au 3e refus', async () => {
    await ctx.dataSource.query(`UPDATE kyc_files SET "rejectionCount" = 2 WHERE id = $1`, [
      await kycFileId(ctx, driver.id),
    ]);
    await appeal().expect(200);
    await decide(ctx, admin, driver.id, 'reject', {
      reason: 'INSUFFICIENT_PROOF',
      comment: 'Justificatifs insuffisants',
    });
    expect((await myKyc(ctx, driver)).body.status).toBe('REJECTED_FINAL');
  });
});
