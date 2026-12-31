import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bearer, registerAccount } from './support/accounts';
import {
  ContractParties,
  contractParties,
  downloadPdf,
  getDocument,
  signPendingDocuments,
  unsignedBooking,
} from './support/contracts';
import { staff } from './support/kyc';
import { openInspection } from './support/inspections';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

describe('MFC-07E Consultation et téléchargement', () => {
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

  const list = (account: { accessToken: string }, query = '') =>
    ctx.http().get(`/me/contracts${query}`).set(bearer(account.accessToken)).expect(200);

  it('chaque partie retrouve ses documents ; un tiers aucun (§6)', async () => {
    const { contract } = await unsignedBooking(ctx, parties);
    const { body: renter } = await list(parties.renter);
    expect(renter.total).toBe(1);
    expect(renter.items[0]).toMatchObject({
      number: contract.number,
      role: 'RENTER',
      status: 'TO_SIGN',
    });
    const { body: owner } = await list(parties.owner);
    expect(owner.items[0]).toMatchObject({ number: contract.number, role: 'OWNER' });
    const stranger = await registerAccount(ctx);
    expect((await list(stranger)).body.total).toBe(0);
  });

  it('consultation journalisée une fois par utilisateur et document par fenêtre de 15 min', async () => {
    const { contract } = await unsignedBooking(ctx, parties);
    const documentId = contract.documents[0].id;
    const views = async (): Promise<string[]> =>
      (
        await ctx.dataSource.query<{ actorId: string }[]>(
          `SELECT "actorId" FROM contract_events WHERE "documentId" = $1 AND type = 'VIEWED'`,
          [documentId],
        )
      ).map((row) => row.actorId);
    const before = (await views()).length;
    for (let i = 0; i < 3; i += 1) await getDocument(ctx, parties.renter, documentId).expect(200);
    await getDocument(ctx, parties.owner, documentId).expect(200);
    const after = await views();
    expect(after.length - before).toBeLessThanOrEqual(2);
    expect(after.filter((id) => id === parties.renter.id)).toHaveLength(1);
    expect(after.filter((id) => id === parties.owner.id)).toHaveLength(1);

    ctx.clock.advance(16 * 60_000);
    await getDocument(ctx, parties.renter, documentId).expect(200);
    expect((await views()).filter((id) => id === parties.renter.id)).toHaveLength(2);
  });

  it('recherche multicritère : type, statut, numéro, période (§3)', async () => {
    const first = await unsignedBooking(ctx, parties, 30);
    await unsignedBooking(ctx, parties, 200);
    await signPendingDocuments(ctx, parties, first.id);
    expect((await list(parties.renter)).body.total).toBe(2);
    expect((await list(parties.renter, '?status=ARCHIVED')).body.items).toEqual([
      expect.objectContaining({ number: first.contract.number }),
    ]);
    expect((await list(parties.renter, '?status=TO_SIGN,PARTIALLY_SIGNED')).body.total).toBe(1);
    expect((await list(parties.renter, '?kind=AMENDMENT')).body.total).toBe(0);
    const prefix = first.contract.number.slice(0, 6);
    expect((await list(parties.renter, `?reference=${prefix}`)).body.total).toBeGreaterThanOrEqual(
      1,
    );
    const future = new Date(ctx.clock.now().getTime() + 86_400_000).toISOString();
    expect((await list(parties.renter, `?from=${future}`)).body.total).toBe(0);
  });

  it('les téléchargements produisent exactement la version archivée (§12)', async () => {
    const { id, contract } = await unsignedBooking(ctx, parties);
    await signPendingDocuments(ctx, parties, id);
    const documentId = contract.documents[0].id;
    const signed = await downloadPdf(ctx, parties.renter, documentId).expect(200);
    expect(signed.headers['content-disposition']).toContain(`${contract.number}-signe.pdf`);
    const original = await downloadPdf(ctx, parties.renter, documentId, 'ORIGINAL').expect(200);
    expect(original.headers['content-disposition']).toContain(`${contract.number}-v1.pdf`);
  });

  it('le support et l’administration accèdent à tous les contrats, accès journalisé', async () => {
    const { contract } = await unsignedBooking(ctx, parties);
    const support = await staff(ctx, 'SUPPORT');
    const { body: all } = await ctx
      .http()
      .get(`/admin/contracts?userId=${parties.renter.id}`)
      .set(bearer(support.accessToken))
      .expect(200);
    expect(all.items[0]).toMatchObject({ number: contract.number, role: 'SUPPORT' });
    await ctx
      .http()
      .get(`/admin/contracts/${contract.id}`)
      .set(bearer(support.accessToken))
      .expect(200);
    const { body } = await getDocument(ctx, support, contract.documents[0].id).expect(200);
    expect(body.actions).toContain('RESEND');
    expect(body.actions).not.toContain('SIGN');
    const [{ count }] = await ctx.dataSource.query(
      `SELECT count(*)::int AS count FROM security_events WHERE type = 'CONTRACT_STAFF_ACCESS' AND "userId" = $1`,
      [support.id],
    );
    expect(count).toBe(2);
    await ctx.http().get('/admin/contracts').set(bearer(parties.renter.accessToken)).expect(403);
  });

  it('document altéré : téléchargement refusé, anomalie signalée, départ bloqué (MFC-07G PRV-001)', async () => {
    const { id, contract } = await unsignedBooking(ctx, parties, 2);
    await signPendingDocuments(ctx, parties, id);
    const [row] = await ctx.dataSource.query(
      `SELECT "signedStorageKey" FROM contract_documents WHERE id = $1`,
      [contract.documents[0].id],
    );
    const path = join(process.env.PRIVATE_STORAGE_DIR!, row.signedStorageKey);
    const encrypted = await readFile(path);
    encrypted[encrypted.length - 1] ^= 0xff;
    await writeFile(path, encrypted);

    const { body } = await ctx
      .http()
      .get(`/contracts/documents/${contract.documents[0].id}/pdf`)
      .set(bearer(parties.renter.accessToken))
      .expect(409);
    expect(body.code).toBe('CONTRACT_INTEGRITY_ANOMALY');
    const { body: document } = await getDocument(ctx, parties.renter, contract.documents[0].id);
    expect(document.integrityStatus).toBe('ANOMALY');
    const [{ count }] = await ctx.dataSource.query(
      `SELECT count(*)::int AS count FROM security_events WHERE type = 'CONTRACT_INTEGRITY_ANOMALY'`,
    );
    expect(count).toBe(1);
    const { body: checkIn } = await openInspection(ctx, parties.owner, id, 'check-in').expect(409);
    expect(checkIn.code).toBe('CONTRACT_NOT_SIGNED');
  });

  describe('lien de partage temporaire (§3, §6)', () => {
    const shares = (documentId: string) => `/contracts/documents/${documentId}/shares`;
    const share = async (documentId: string) => {
      const { body } = await ctx
        .http()
        .post(shares(documentId))
        .set(bearer(parties.renter.accessToken))
        .expect(201);
      return { id: body.id as string, path: new URL(body.url as string).pathname };
    };

    it('ouvre le document sans compte, trace l’ouverture et prévient les parties', async () => {
      const { contract } = await unsignedBooking(ctx, parties);
      const documentId = contract.documents[0].id;
      const { path } = await share(documentId);
      const file = await ctx.http().get(path).buffer(true).expect(200);
      expect(file.headers['content-type']).toBe('application/pdf');
      expect(file.headers['referrer-policy']).toBe('no-referrer');
      const events = await ctx.dataSource.query<{ type: string }[]>(
        `SELECT type FROM contract_events WHERE "documentId" = $1 AND type LIKE 'SHARE%' ORDER BY "occurredAt"`,
        [documentId],
      );
      expect(events.map(({ type }) => type)).toEqual(['SHARED', 'SHARE_OPENED']);
      const notified = await ctx.dataSource.query<unknown[]>(
        `SELECT 1 FROM notifications WHERE template = 'CONTRACT_SHARED'`,
      );
      expect(notified).toHaveLength(2);
      const { body } = await ctx
        .http()
        .get(shares(documentId))
        .set(bearer(parties.renter.accessToken))
        .expect(200);
      expect(body.items).toEqual([expect.objectContaining({ openings: 1 })]);
      expect(JSON.stringify(body)).not.toContain(path.split('/').at(-1));
    });

    it('se ferme à l’échéance ou sur demande, et reste interdit à un tiers', async () => {
      const { contract } = await unsignedBooking(ctx, parties);
      const documentId = contract.documents[0].id;
      const closed = await share(documentId);
      await ctx
        .http()
        .delete(`${shares(documentId)}/${closed.id}`)
        .set(bearer(parties.owner.accessToken))
        .expect(404);
      await ctx
        .http()
        .delete(`${shares(documentId)}/${closed.id}`)
        .set(bearer(parties.renter.accessToken))
        .expect(204);
      await ctx.http().get(closed.path).expect(410);

      const expired = await share(documentId);
      ctx.clock.advance(73 * 3_600_000);
      await ctx.http().get(expired.path).expect(410);
      await ctx.http().get('/shared/contracts/inconnu').expect(410);

      const stranger = await registerAccount(ctx);
      await ctx.http().post(shares(documentId)).set(bearer(stranger.accessToken)).expect(404);
    });
  });
});
