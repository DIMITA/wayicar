import { bearer, RegisteredAccount } from './support/accounts';
import { decide, myKyc, staff, subjects, uploadIdentity, uploadLicence } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { publishedVehicle, verifiedOwner } from './support/vehicles';

/** WF : « un même compte peut cumuler les deux rôles ». Les pièces dépendent du rôle. */
describe('MFC-02 Pièce supplémentaire d’un compte déjà vérifié', () => {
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
    await ctx
      .http()
      .post('/me/roles')
      .set(bearer(owner.accessToken))
      .send({ role: 'DRIVER' })
      .expect((response) => expect(response.status).toBeLessThan(300));
  });
  afterAll(() => ctx.app.close());

  const send = async () => {
    await uploadLicence(ctx, owner).expect(201);
    return ctx.http().post('/me/kyc/submit').set(bearer(owner.accessToken));
  };

  it('réclame le permis sans retirer la vérification', async () => {
    const { body } = await myKyc(ctx, owner);
    expect(body).toMatchObject({
      status: 'VERIFIED',
      canSubmit: false,
      gaps: { missing: ['DRIVING_LICENCE'] },
    });
  });

  it('le permis validé complète le dossier ; l’annonce reste en ligne pendant l’examen', async () => {
    const vehicleId = await publishedVehicle(ctx, owner, admin);
    expect((await send()).status).toBe(200);
    const reviewing = (await myKyc(ctx, owner)).body;
    expect(reviewing).toMatchObject({ status: 'VERIFIED', canSubmit: false });
    await ctx.http().get(`/vehicles/${vehicleId}`).expect(200);

    const queue = await ctx
      .http()
      .get('/admin/kyc/files')
      .set(bearer(admin.accessToken))
      .expect(200);
    expect(queue.body.map((file: { userId: string }) => file.userId)).toEqual([owner.id]);

    await decide(ctx, admin, owner.id, 'approve', { comment: 'Permis conforme' });
    const verified = (await myKyc(ctx, owner)).body;
    expect(verified.status).toBe('VERIFIED');
    expect(verified.gaps.missing).toEqual([]);
    expect(verified.documents.map((doc: { status: string }) => doc.status)).toEqual([
      'ACCEPTED',
      'ACCEPTED',
      'ACCEPTED',
    ]);
    expect(verified.expiresOn).toBe('2030-05-31');
    expect(subjects(ctx, owner)).toContain('Document validé');
  });

  it('un permis refusé se remplace, le compte reste vérifié comme propriétaire', async () => {
    expect((await send()).status).toBe(200);
    await decide(ctx, admin, owner.id, 'reject', {
      reason: 'DOCUMENT_UNREADABLE',
      comment: 'Verso flou',
    });
    const { body } = await myKyc(ctx, owner);
    expect(body).toMatchObject({ status: 'VERIFIED', gaps: { toReplace: ['DRIVING_LICENCE'] } });
    expect(body.userMessage).toContain('illisible');
    expect(subjects(ctx, owner)).toContain('Document refusé');
    expect((await send()).status).toBe(200);
  });

  it('refuse de remplacer une pièce déjà validée', async () => {
    const { body } = await uploadIdentity(ctx, owner).expect(409);
    expect(body.code).toBe('KYC_DOCUMENTS_LOCKED');
  });

  it('sans pièce en attente, aucune décision n’est possible', async () => {
    const { body } = await decide(ctx, admin, owner.id, 'approve', { comment: 'Conforme' }, 409);
    expect(body.code).toBe('KYC_TRANSITION_FORBIDDEN');
  });
});
