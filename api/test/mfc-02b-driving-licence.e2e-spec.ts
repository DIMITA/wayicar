import { bearer, registerAccount, RegisteredAccount } from './support/accounts';
import {
  JPEG,
  decide,
  myKyc,
  staff,
  submittedDriver,
  uploadIdentity,
  uploadLicence,
  uploadSelfie,
} from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { KycGate, KycPurpose } from '../src/modules/kyc/kyc-gate';

describe('MFC-02B Vérification du permis de conduire', () => {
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

  it('enregistre un permis recto verso avec ses catégories', async () => {
    const { body } = await uploadLicence(ctx, account, { categories: 'a, b' }).expect(201);
    expect(body).toMatchObject({
      type: 'DRIVING_LICENCE',
      status: 'DRAFT',
      categories: ['A', 'B'],
      issueDate: '2015-06-01',
      sides: ['FRONT', 'BACK'],
    });
  });

  it('Un permis expiré est rejeté', async () => {
    const { body } = await uploadLicence(ctx, account, { expiryDate: '2026-10-18' }).expect(422);
    expect(body.code).toBe('DOCUMENT_EXPIRED');
  });

  it('refuse un permis sans la catégorie B', async () => {
    const { body } = await uploadLicence(ctx, account, { categories: 'A,C' }).expect(422);
    expect(body).toMatchObject({ code: 'LICENCE_CATEGORY_INSUFFICIENT' });
  });

  it('exige les deux faces du permis', async () => {
    const { body } = await uploadLicence(ctx, account, {}, { front: JPEG }).expect(400);
    expect(body.code).toBe('KYC_DOCUMENT_SIDE_MISSING');
  });

  it('refuse la transmission d’un dossier conducteur sans permis', async () => {
    await uploadIdentity(ctx, account).expect(201);
    await uploadSelfie(ctx, account).expect(201);
    const { body } = await ctx
      .http()
      .post('/me/kyc/submit')
      .set(bearer(account.accessToken))
      .expect(422);
    expect(body).toMatchObject({
      code: 'KYC_INCOMPLETE',
      details: { missing: ['DRIVING_LICENCE'] },
    });
  });

  it('signale au relecteur un permis à un autre nom que la pièce d’identité', async () => {
    await uploadIdentity(ctx, account).expect(201);
    await uploadLicence(ctx, account, { lastName: 'Diallo' }).expect(201);
    await uploadSelfie(ctx, account).expect(201);
    await ctx.http().post('/me/kyc/submit').set(bearer(account.accessToken)).expect(200);
    const admin = await staff(ctx, 'ADMIN');
    const { body } = await ctx.http().get('/admin/kyc/files').set(bearer(admin.accessToken));
    expect(body[0].anomalies).toEqual(['NAME_MISMATCH_LICENCE']);
  });

  describe('KycGate (RM-004, RG-KYC-01 à 03)', () => {
    const gate = () => ctx.app.get(KycGate);

    it('bloque la réservation tant que le KYC n’est pas validé', async () => {
      await expect(gate().assertVerified(account.id, KycPurpose.Booking)).rejects.toMatchObject({
        code: 'KYC_REQUIRED',
        details: { status: 'NOT_STARTED', purpose: 'BOOKING' },
      });
    });

    it('autorise la réservation après validation', async () => {
      const driver = await submittedDriver(ctx);
      const admin = await staff(ctx, 'ADMIN');
      await decide(ctx, admin, driver.id, 'approve', { comment: 'Conforme' });
      await expect(gate().assertVerified(driver.id, KycPurpose.Booking)).resolves.toBeUndefined();
      await expect(gate().assertVerified(driver.id, KycPurpose.Listing)).resolves.toBeUndefined();
    });

    it('bloque la réservation d’un propriétaire validé sans permis', async () => {
      const owner = await registerAccount(ctx, { roles: ['OWNER'] });
      await uploadIdentity(ctx, owner).expect(201);
      await uploadSelfie(ctx, owner).expect(201);
      await ctx.http().post('/me/kyc/submit').set(bearer(owner.accessToken)).expect(200);
      const admin = await staff(ctx, 'ADMIN');
      await decide(ctx, admin, owner.id, 'approve', { comment: 'Conforme' });

      await expect(gate().assertVerified(owner.id, KycPurpose.Listing)).resolves.toBeUndefined();
      await expect(gate().assertVerified(owner.id, KycPurpose.Booking)).rejects.toMatchObject({
        code: 'KYC_REQUIRED',
        details: { missingDocuments: ['DRIVING_LICENCE'] },
      });
    });

    it('bloque toute nouvelle location quand le permis a expiré (RG-KYC-03)', async () => {
      const driver = await submittedDriver(ctx);
      const admin = await staff(ctx, 'ADMIN');
      await decide(ctx, admin, driver.id, 'approve', { comment: 'Conforme' });
      await ctx.dataSource.query(
        `UPDATE kyc_files SET "expiresOn" = '2026-01-01' WHERE "userId" = $1`,
        [driver.id],
      );
      await expect(gate().assertVerified(driver.id, KycPurpose.Booking)).rejects.toMatchObject({
        code: 'KYC_REQUIRED',
        details: { status: 'EXPIRED' },
      });
      expect((await myKyc(ctx, driver)).body.status).toBe('EXPIRED');
    });
  });
});
