import { bearer, registerAccount, RegisteredAccount } from './support/accounts';
import {
  PDF,
  PNG,
  decide,
  kycFileId,
  myKyc,
  staff,
  subjects,
  submittedDriver,
  uploadIdentity,
  uploadSelfie,
} from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

describe('MFC-02C Selfie et preuve de vie (revue manuelle en phase 1)', () => {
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

  it('enregistre un selfie', async () => {
    const { body } = await uploadSelfie(ctx, account, PNG).expect(201);
    expect(body).toMatchObject({ type: 'SELFIE', status: 'DRAFT', sides: ['FRONT'] });
  });

  it('refuse un PDF comme selfie', async () => {
    const { body } = await uploadSelfie(ctx, account, PDF).expect(415);
    expect(body.code).toBe('FILE_TYPE_UNSUPPORTED');
  });

  it('exige un fichier', async () => {
    const { body } = await ctx
      .http()
      .post('/me/kyc/documents/selfie')
      .set(bearer(account.accessToken))
      .expect(400);
    expect(body.code).toBe('FILE_REQUIRED');
  });

  it('Une image de mauvaise qualité déclenche une nouvelle capture', async () => {
    const driver = await submittedDriver(ctx);
    const support = await staff(ctx, 'SUPPORT');
    await decide(ctx, support, driver.id, 'request-info', {
      documents: ['SELFIE'],
      message: 'Votre selfie est trop sombre. Reprenez-le face à une source de lumière.',
    });
    const { body } = await myKyc(ctx, driver);
    expect(body).toMatchObject({ status: 'INFO_REQUIRED', gaps: { toReplace: ['SELFIE'] } });
    expect(subjects(ctx, driver)).toContain('Compléments requis pour votre vérification');
  });

  it('Une fraude détectée entraîne un refus, sans révéler la suspicion', async () => {
    const driver = await submittedDriver(ctx);
    const admin = await staff(ctx, 'ADMIN');
    await decide(ctx, admin, driver.id, 'reject', {
      reason: 'SUSPECTED_FRAUD',
      comment: 'Photo d’écran manifeste',
    });
    const { body } = await myKyc(ctx, driver);
    expect(body).toMatchObject({ status: 'REJECTED', rejection: { code: 'UNABLE_TO_VERIFY' } });
    expect(JSON.stringify(body)).not.toMatch(/fraud|écran/i);
  });

  it('suspend temporairement le parcours après plusieurs échecs biométriques', async () => {
    const driver = await submittedDriver(ctx);
    const admin = await staff(ctx, 'ADMIN');
    await ctx.dataSource.query(`UPDATE kyc_files SET "selfieFailureCount" = 2 WHERE id = $1`, [
      await kycFileId(ctx, driver.id),
    ]);
    await decide(ctx, admin, driver.id, 'reject', {
      reason: 'BIOMETRIC_FAILURE',
      comment: 'Le visage ne correspond pas à la photo de la CNI',
    });
    const { body: view } = await myKyc(ctx, driver);
    expect(view.lockedUntil).not.toBeNull();

    const { body } = await uploadIdentity(ctx, driver).expect(429);
    expect(body.code).toBe('KYC_TEMPORARILY_LOCKED');
  });
});
