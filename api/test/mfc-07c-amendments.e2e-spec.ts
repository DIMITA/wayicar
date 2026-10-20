import { RegisteredAccount } from './support/accounts';
import { act, inHours, MOBILE_MONEY, simulate, subjectsOf } from './support/bookings';
import {
  adminAction,
  ContractParties,
  ContractBody,
  contractParties,
  DocumentBody,
  getContract,
  getDocument,
  signDocument,
  signPendingDocuments,
  unsignedBooking,
} from './support/contracts';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

const readings = { mileageKm: 85_000, fuelLevelPercent: 75 };

describe('MFC-07C Gestion des avenants', () => {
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

  /** Contrat signé par les deux parties, départ dans `startInHours`, 48 h de location. */
  async function signedBooking(startInHours = 48) {
    const { id, contract } = await unsignedBooking(ctx, parties, startInHours);
    await signPendingDocuments(ctx, parties, id);
    return { id, contract: contract.documents[0] };
  }

  /** Prolongation demandée par le locataire, acceptée et payée : modification appliquée. */
  async function extend(
    id: string,
    endInHours: number,
    requester: RegisteredAccount = parties.renter,
  ) {
    const { body: change } = await act(ctx, requester, id, 'changes', {
      endAt: inHours(ctx, endInHours),
    }).expect(201);
    const other = requester.id === parties.renter.id ? parties.owner : parties.renter;
    const { body: accepted } = await act(ctx, other, id, `changes/${change.id}/accept`).expect(200);
    if (accepted.status === 'APPLIED') return;
    const { body: payment } = await act(
      ctx,
      parties.renter,
      id,
      `changes/${change.id}/payment`,
      MOBILE_MONEY,
    ).expect(200);
    await simulate(ctx, parties.admin, payment.id, 'success').expect(200);
  }

  const documentsOf = async (id: string): Promise<DocumentBody[]> =>
    ((await getContract(ctx, parties.renter, id).expect(200)).body as ContractBody).documents;

  it('une modification validée génère un avenant rattaché au contrat, qui reste inchangé (§5, §6)', async () => {
    const { id, contract } = await signedBooking();
    ctx.messages.clear();
    await extend(id, 120);
    const documents = await documentsOf(id);
    expect(documents.map((d) => [d.kind, d.sequence, d.status])).toEqual([
      ['CONTRACT', 0, 'ARCHIVED'],
      ['AMENDMENT', 1, 'TO_SIGN'],
    ]);
    expect(documents[0].sha256).toBe(contract.sha256);
    const amendment = documents[1];
    expect(amendment.number).toBe(`${contract.number}-A1`);
    const { body } = await getDocument(ctx, parties.owner, amendment.id).expect(200);
    expect(body.amendment).toMatchObject({ kind: 'EXTENSION', previousDocumentId: contract.id });
    expect(body.amendment.changes.map((c: { field: string }) => c.field)).toEqual(
      expect.arrayContaining(['period.end', 'period.days', 'price.rental', 'price.total']),
    );
    expect(body.sections.map((s: { body: string }) => s.body).join('\n')).toContain('→');
    expect(subjectsOf(ctx, parties.renter)).toContain('Avenant à signer');
    expect(subjectsOf(ctx, parties.owner)).toContain('Avenant à signer');
  });

  it('l’avenant se signe comme le contrat ; le départ attend sa signature', async () => {
    const { id } = await signedBooking(4);
    await extend(id, 100);
    const [, amendment] = await documentsOf(id);
    const { body } = await act(ctx, parties.owner, id, 'check-in', readings).expect(409);
    expect(body.code).toBe('CONTRACT_NOT_SIGNED');
    await signDocument(ctx, parties.renter, amendment.id);
    const { body: signed } = await signDocument(ctx, parties.owner, amendment.id);
    expect(signed.status).toBe('ARCHIVED');
    expect(subjectsOf(ctx, parties.renter)).toContain('Avenant signé');
    await act(ctx, parties.owner, id, 'check-in', readings).expect(200);
  });

  it('nouvelle modification avant signature de l’avenant : nouvelle version du même avenant', async () => {
    const { id, contract } = await signedBooking();
    await extend(id, 120);
    await extend(id, 140);
    const documents = await documentsOf(id);
    expect(documents).toHaveLength(2);
    expect(documents[1]).toMatchObject({ sequence: 1, version: 2, status: 'TO_SIGN' });
    const { body } = await getDocument(ctx, parties.renter, documents[1].id).expect(200);
    expect(body.amendment.previousDocumentId).toBe(contract.id);
    expect(body.versions.map((v: { status: string }) => v.status)).toEqual([
      'TO_SIGN',
      'SUPERSEDED',
    ]);
  });

  it('les avenants sont numérotés séquentiellement, chacun comparé aux dernières conditions signées', async () => {
    const { id, contract } = await signedBooking();
    await extend(id, 120);
    const [, first] = await documentsOf(id);
    await signPendingDocuments(ctx, parties, id);
    await extend(id, 150);
    const documents = await documentsOf(id);
    expect(documents.map((d) => d.number)).toEqual([
      contract.number,
      `${contract.number}-A1`,
      `${contract.number}-A2`,
    ]);
    const { body } = await getDocument(ctx, parties.renter, documents[2].id).expect(200);
    expect(body.amendment.previousDocumentId).toBe(first.id);
  });

  describe('avenant manuel (§4 décision administrative, §9)', () => {
    it('l’administration crée un avenant motivé, signé ensuite par les parties', async () => {
      const { id } = await signedBooking();
      const { body: contract } = await getContract(ctx, parties.renter, id).expect(200);
      const { body } = await adminAction(ctx, parties.admin, `${contract.id}/amendments`, {
        reason: 'Accord amiable',
        note: 'Le carburant est fourni par le propriétaire.',
      }).expect(201);
      expect(body).toMatchObject({ kind: 'AMENDMENT', sequence: 1, status: 'TO_SIGN' });
      expect(body.amendment).toMatchObject({
        kind: 'ADMIN',
        note: 'Le carburant est fourni par le propriétaire.',
      });
      expect(body.sections.map((s: { body: string }) => s.body).join('\n')).toContain(
        'Le carburant est fourni par le propriétaire.',
      );
    });

    it('réservé à l’administration, et seulement sur un contrat signé', async () => {
      const { contract } = await unsignedBooking(ctx, parties);
      const support = await staff(ctx, 'SUPPORT');
      const body = { reason: 'Accord', note: 'Texte' };
      await adminAction(ctx, support, `${contract.id}/amendments`, body).expect(403);
      await adminAction(ctx, parties.owner, `${contract.id}/amendments`, body).expect(403);
      const { body: error } = await adminAction(
        ctx,
        parties.admin,
        `${contract.id}/amendments`,
        body,
      ).expect(409);
      expect(error.code).toBe('CONTRACT_NOT_SIGNED');
    });
  });

  it('un avenant signé est immuable', async () => {
    const { id } = await signedBooking();
    await extend(id, 120);
    await signPendingDocuments(ctx, parties, id);
    const [, amendment] = await documentsOf(id);
    expect(amendment.status).toBe('ARCHIVED');
    await expect(
      ctx.dataSource.query(`UPDATE contract_documents SET status = 'TO_SIGN' WHERE id = $1`, [
        amendment.id,
      ]),
    ).rejects.toThrow(/définitif/);
    await adminAction(ctx, parties.admin, `documents/${amendment.id}/regenerate`, {
      reason: 'Essai',
    }).expect(409);
  });
});
