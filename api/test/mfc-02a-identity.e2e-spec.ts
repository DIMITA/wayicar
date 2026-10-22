import { bearer, registerAccount, RegisteredAccount } from './support/accounts';
import {
  JPEG,
  PDF,
  decide,
  myKyc,
  staff,
  subjects,
  submittedDriver,
  uploadIdentity,
  uploadLicence,
  uploadSelfie,
} from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

describe('MFC-02A Vérification de l’identité', () => {
  let ctx: TestContext;
  let account: RegisteredAccount;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    account = await registerAccount(ctx);
  });
  afterAll(() => ctx.app.close());

  it('expose un dossier non commencé avec les documents requis pour un conducteur', async () => {
    const { body } = await myKyc(ctx, account);
    expect(body).toMatchObject({
      status: 'NOT_STARTED',
      requiredDocuments: ['IDENTITY', 'DRIVING_LICENCE', 'SELFIE'],
      documents: [],
      canSubmit: false,
    });
  });

  it('expose les exigences du dossier lues dans les paramètres (délai, permis, fichiers)', async () => {
    await ctx.http().get('/kyc/requirements').expect(401);
    const { body } = await ctx
      .http()
      .get('/kyc/requirements')
      .set(bearer(account.accessToken))
      .expect(200);
    expect(body).toEqual({
      reviewSlaHours: 24,
      acceptedLicenceCategories: ['B'],
      requiredDocuments: {
        driver: ['IDENTITY', 'DRIVING_LICENCE', 'SELFIE'],
        owner: ['IDENTITY', 'SELFIE'],
      },
      files: {
        maxBytes: 8 * 1024 * 1024,
        documentMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
        selfieMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
      },
      appeal: { maxAppeals: 1, windowDays: 30 },
    });
  });

  it('Idempotency-Key : une pièce renvoyée n’est enregistrée qu’une fois', async () => {
    const first = await uploadIdentity(ctx, account).set('Idempotency-Key', 'cni-1').expect(201);
    const again = await uploadIdentity(ctx, account).set('Idempotency-Key', 'cni-1').expect(201);
    expect(again.body).toEqual(first.body);
    const selfie = await uploadSelfie(ctx, account).set('Idempotency-Key', 'selfie-1').expect(201);
    expect(
      (await uploadSelfie(ctx, account).set('Idempotency-Key', 'selfie-1').expect(201)).body,
    ).toEqual(selfie.body);
    await uploadSelfie(ctx, account, PDF).set('Idempotency-Key', 'selfie-1').expect(422);
    const [{ n }] = await ctx.dataSource.query(
      `SELECT count(*)::int AS n FROM kyc_documents WHERE "userId" = $1`,
      [account.id],
    );
    expect(n).toBe(2);
  });

  it('enregistre une CNI recto verso sans exposer son numéro complet', async () => {
    const { body } = await uploadIdentity(ctx, account).expect(201);
    expect(body).toMatchObject({
      type: 'IDENTITY',
      kind: 'NATIONAL_ID',
      status: 'DRAFT',
      documentNumberLast4: '7890',
      expiryDate: '2032-02-28',
      sides: ['FRONT', 'BACK'],
    });
    expect(JSON.stringify(body)).not.toContain('1234567890');
  });

  it('accepte un passeport sans verso et un scan PDF', async () => {
    await uploadIdentity(ctx, account, { kind: 'PASSPORT' }, { front: PDF }).expect(201);
  });

  it('exige le verso de la CNI', async () => {
    const { body } = await uploadIdentity(ctx, account, {}, { front: JPEG }).expect(400);
    expect(body).toMatchObject({ code: 'KYC_DOCUMENT_SIDE_MISSING', details: { sides: ['BACK'] } });
  });

  it('Un document expiré est rejeté', async () => {
    const { body } = await uploadIdentity(ctx, account, { expiryDate: '2025-01-01' }).expect(422);
    expect(body.code).toBe('DOCUMENT_EXPIRED');
  });

  it('refuse des dates incohérentes', async () => {
    const { body } = await uploadIdentity(ctx, account, { issueDate: '2033-01-01' }).expect(422);
    expect(body.code).toBe('DOCUMENT_DATES_INVALID');
  });

  it("refuse un fichier dont le contenu n'est ni une image ni un PDF", async () => {
    const { body } = await uploadIdentity(
      ctx,
      account,
      {},
      { front: Buffer.from('<script>'), back: JPEG },
    ).expect(415);
    expect(body.code).toBe('FILE_TYPE_UNSUPPORTED');
  });

  it('refuse un type de pièce inconnu', async () => {
    await uploadIdentity(ctx, account, { kind: 'PERMIS_DE_PECHE' }).expect(400);
  });

  it('remplace la version précédente en conservant l’historique', async () => {
    await uploadIdentity(ctx, account).expect(201);
    await uploadIdentity(ctx, account, { documentNumber: 'BJ-5555' }).expect(201);
    const { body } = await myKyc(ctx, account);
    expect(body.documents).toHaveLength(1);
    expect(body.documents[0].documentNumberLast4).toBe('5555');
    const [{ count }] = await ctx.dataSource.query(
      `SELECT count(*)::int AS count FROM kyc_documents WHERE "userId" = $1 AND status = 'REPLACED'`,
      [account.id],
    );
    expect(count).toBe(1);
  });

  it('ne sert jamais les pièces par le dossier public /files', async () => {
    await uploadIdentity(ctx, account).expect(201);
    const [{ frontKey }] = await ctx.dataSource.query(
      `SELECT "frontKey" FROM kyc_documents WHERE "userId" = $1`,
      [account.id],
    );
    await ctx.http().get(`/files/${frontKey}`).expect(404);
  });

  it('Un document valide permet d’obtenir le statut « Validé » et l’utilisateur est notifié', async () => {
    const driver = await submittedDriver(ctx);
    expect((await myKyc(ctx, driver)).body.status).toBe('MANUAL_REVIEW');
    const admin = await staff(ctx, 'ADMIN');
    await decide(ctx, admin, driver.id, 'approve', { comment: 'Pièces conformes et lisibles' });

    const { body } = await myKyc(ctx, driver);
    expect(body).toMatchObject({ status: 'VERIFIED', expiresOn: '2030-05-31' });
    expect(body.documents.every((doc: { status: string }) => doc.status === 'ACCEPTED')).toBe(true);
    const me = await ctx.http().get('/me').set(bearer(driver.accessToken)).expect(200);
    expect(me.body.kycStatus).toBe('VERIFIED');
    expect(subjects(ctx, driver)).toEqual(
      expect.arrayContaining(['Dossier de vérification reçu', 'Identité vérifiée']),
    );
  });

  it('Une image illisible déclenche une nouvelle demande', async () => {
    const driver = await submittedDriver(ctx);
    const support = await staff(ctx, 'SUPPORT');
    await decide(ctx, support, driver.id, 'request-info', {
      documents: ['IDENTITY'],
      message: 'Le recto de votre CNI est flou. Reprenez la photo bien à plat.',
    });
    const { body } = await myKyc(ctx, driver);
    expect(body).toMatchObject({
      status: 'INFO_REQUIRED',
      requestedDocuments: ['IDENTITY'],
      userMessage: 'Le recto de votre CNI est flou. Reprenez la photo bien à plat.',
      gaps: { toReplace: ['IDENTITY'] },
      canSubmit: false,
    });
    expect(subjects(ctx, driver)).toContain('Compléments requis pour votre vérification');

    await uploadIdentity(ctx, driver).expect(201);
    const resubmitted = await ctx
      .http()
      .post('/me/kyc/submit')
      .set(bearer(driver.accessToken))
      .expect(200);
    expect(resubmitted.body.status).toBe('MANUAL_REVIEW');
  });

  it('signale au relecteur une pièce déjà utilisée par un autre compte (doublon)', async () => {
    const first = await submittedDriver(ctx);
    const second = await registerAccount(ctx);
    await uploadIdentity(ctx, second).expect(201);
    await uploadLicence(ctx, second, { documentNumber: 'PC-000111' }).expect(201);
    await uploadSelfie(ctx, second).expect(201);
    await ctx.http().post('/me/kyc/submit').set(bearer(second.accessToken)).expect(200);

    const admin = await staff(ctx, 'ADMIN');
    const { body } = await ctx
      .http()
      .get('/admin/kyc/files')
      .set(bearer(admin.accessToken))
      .expect(200);
    const flagged = body.find((file: { userId: string }) => file.userId === second.id);
    expect(flagged.anomalies).toContain('DUPLICATE_DOCUMENT');
    expect(body.find((file: { userId: string }) => file.userId === first.id)).toBeDefined();
  });

  it("verrouille le nom et la date de naissance du profil une fois l'identité transmise", async () => {
    const driver = await submittedDriver(ctx);
    const { body } = await ctx
      .http()
      .patch('/me')
      .set(bearer(driver.accessToken))
      .send({ lastName: 'Diallo' })
      .expect(409);
    expect(body.code).toBe('IDENTITY_LOCKED');
    await ctx
      .http()
      .patch('/me')
      .set(bearer(driver.accessToken))
      .send({ city: 'Cotonou' })
      .expect(200);
  });

  it('refuse le dépôt d’un document pendant la revue', async () => {
    const driver = await submittedDriver(ctx);
    const { body } = await uploadIdentity(ctx, driver).expect(409);
    expect(body.code).toBe('KYC_DOCUMENTS_LOCKED');
  });
});
