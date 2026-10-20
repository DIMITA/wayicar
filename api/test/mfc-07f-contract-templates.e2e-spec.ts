import { bearer, RegisteredAccount } from './support/accounts';
import {
  ContractParties,
  contractParties,
  getDocument,
  unsignedBooking,
} from './support/contracts';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

describe('MFC-07F Gestion des modèles de contrats', () => {
  let ctx: TestContext;
  let parties: ContractParties;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.clock.reset();
    parties = await contractParties(ctx);
  });
  afterAll(() => ctx.app.close());

  const templates = (account: RegisteredAccount) => ({
    get: (path = '') =>
      ctx.http().get(`/admin/contract-templates${path}`).set(bearer(account.accessToken)),
    post: (path = '', body: Record<string, unknown> = {}) =>
      ctx
        .http()
        .post(`/admin/contract-templates${path}`)
        .set(bearer(account.accessToken))
        .send(body),
    patch: (path: string, body: Record<string, unknown>) =>
      ctx
        .http()
        .patch(`/admin/contract-templates${path}`)
        .set(bearer(account.accessToken))
        .send(body),
    delete: (path: string) =>
      ctx.http().delete(`/admin/contract-templates${path}`).set(bearer(account.accessToken)),
  });

  async function builtInRental() {
    await unsignedBooking(ctx, parties);
    const { body } = await templates(parties.admin).get('?type=RENTAL').expect(200);
    return body[0] as { id: string; version: number; sections: { title: string; body: string }[] };
  }

  it('le modèle par défaut est publié au premier contrat, marqué à valider par un juriste', async () => {
    const template = await builtInRental();
    expect(template).toMatchObject({
      type: 'RENTAL',
      countryCode: '*',
      language: 'fr',
      version: 1,
      status: 'PUBLISHED',
      builtIn: true,
    });
    expect((template as unknown as { title: string }).title).toContain(
      'à faire valider par un juriste',
    );
  });

  it('cycle complet : brouillon, revue, refus, publication ; l’ancienne version est archivée (§5, §7)', async () => {
    const original = await builtInRental();
    const admin = templates(parties.admin);
    const { body: draft } = await admin.post('', { fromTemplateId: original.id }).expect(201);
    expect(draft).toMatchObject({ version: 2, status: 'DRAFT', builtIn: false });

    const broken = [...original.sections, { title: 'Bonus', body: '{{renter.salaire}}' }];
    await admin.patch(`/${draft.id}`, { sections: broken }).expect(200);
    const { body: invalid } = await admin.post(`/${draft.id}/submit`).expect(422);
    expect(invalid).toMatchObject({
      code: 'CONTRACT_TEMPLATE_INVALID',
      details: { unknownVariables: ['renter.salaire'], missingVariables: [] },
    });

    const sections = [
      ...original.sections,
      { title: 'Clause ajoutée', body: 'Véhicule {{vehicle.plateNumber}} remis propre.' },
    ];
    await admin.patch(`/${draft.id}`, { sections, title: 'Contrat v2' }).expect(200);
    await admin.post(`/${draft.id}/submit`).expect(200);
    const { body: locked } = await admin.patch(`/${draft.id}`, { title: 'Encore' }).expect(409);
    expect(locked.code).toBe('CONTRACT_TEMPLATE_LOCKED');
    await admin.post(`/${draft.id}/reject`, { comment: 'Clause à reformuler' }).expect(200);
    await admin.post(`/${draft.id}/submit`).expect(200);
    const { body: published } = await admin.post(`/${draft.id}/publish`).expect(200);
    expect(published.status).toBe('PUBLISHED');
    expect((await admin.get(`/${original.id}`).expect(200)).body.status).toBe('ARCHIVED');

    const { contract } = await unsignedBooking(ctx, parties, 200);
    const { body: document } = await getDocument(ctx, parties.renter, contract.documents[0].id);
    expect(document.templateVersion).toBe(2);
    expect(document.title).toBe('Contrat v2');
    expect(document.sections.map((s: { title: string }) => s.title)).toContain('Clause ajoutée');
  });

  it('un modèle publié est immuable et ne se supprime pas ; un brouillon se supprime (§6, §9)', async () => {
    const original = await builtInRental();
    const admin = templates(parties.admin);
    await expect(
      ctx.dataSource.query(`UPDATE contract_templates SET title = 'x' WHERE id = $1`, [
        original.id,
      ]),
    ).rejects.toThrow(/non modifiable/);
    expect((await admin.delete(`/${original.id}`).expect(409)).body.code).toBe(
      'CONTRACT_TEMPLATE_LOCKED',
    );
    const { body: draft } = await admin.post('', { fromTemplateId: original.id }).expect(201);
    await admin.delete(`/${draft.id}`).expect(204);
    await admin.get(`/${draft.id}`).expect(404);
  });

  it('un modèle propre au pays prime sur le modèle de tous les pays (§6 pays/langue/type)', async () => {
    const original = await builtInRental();
    const admin = templates(parties.admin);
    const { body: draft } = await admin
      .post('', {
        type: 'RENTAL',
        countryCode: 'BJ',
        title: 'Contrat Bénin',
        sections: original.sections,
      })
      .expect(201);
    expect(draft).toMatchObject({ countryCode: 'BJ', version: 1 });
    await admin.post(`/${draft.id}/submit`).expect(200);
    await admin.post(`/${draft.id}/publish`).expect(200);
    const { contract } = await unsignedBooking(ctx, parties, 200);
    const { body } = await getDocument(ctx, parties.renter, contract.documents[0].id);
    expect(body.title).toBe('Contrat Bénin');
  });

  it('prévisualisation avec des données fictives et catalogue des variables (§3)', async () => {
    const original = await builtInRental();
    const support = templates(await staff(ctx, 'SUPPORT'));
    const { body: preview } = await support.get(`/${original.id}/preview`).expect(200);
    const text = preview.sections.map((s: { body: string }) => s.body).join('\n');
    expect(text).toContain('Awa Exemple');
    expect(text).not.toMatch(/\{\{/);
    const { body: variables } = await support.get('/variables/AMENDMENT').expect(200);
    expect(variables).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'amendment.changes', required: true }),
      ]),
    );
  });

  it('gestion réservée à l’administration ; le support consulte (§9)', async () => {
    const original = await builtInRental();
    const support = templates(await staff(ctx, 'SUPPORT'));
    await support.get().expect(200);
    await support.post('', { fromTemplateId: original.id }).expect(403);
    await templates(parties.renter).get().expect(403);
    const [{ count }] = await ctx.dataSource.query(
      `SELECT count(*)::int AS count FROM security_events WHERE type = 'CONTRACT_TEMPLATE_CHANGED'`,
    );
    expect(count).toBe(0);
    await templates(parties.admin).post('', { fromTemplateId: original.id }).expect(201);
    const [{ count: after }] = await ctx.dataSource.query(
      `SELECT count(*)::int AS count FROM security_events WHERE type = 'CONTRACT_TEMPLATE_CHANGED'`,
    );
    expect(after).toBe(1);
  });
});
