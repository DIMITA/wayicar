import { createHash } from 'node:crypto';
import { PDFDocument } from 'pdf-lib';
import { PrivateFileStorage } from '../src/storage/private-file-storage';
import { act } from './support/bookings';
import {
  adminAction,
  ContractParties,
  contractParties,
  downloadPdf,
  getDocument,
  signDocument,
  signPendingDocuments,
  unsignedBooking,
} from './support/contracts';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

const sha256 = (content: Buffer) => createHash('sha256').update(content).digest('hex');

describe('MFC-07D Archivage et conservation des contrats', () => {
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

  it('archivage automatique après signature : document scellé, empreinte et conservation (§5, §12)', async () => {
    const { id, contract } = await unsignedBooking(ctx, parties);
    await signPendingDocuments(ctx, parties, id);
    const { body } = await getDocument(ctx, parties.renter, contract.documents[0].id).expect(200);
    expect(body.status).toBe('ARCHIVED');
    const sealedYear = new Date(body.sealedAt as string).getUTCFullYear();
    expect(body.retentionUntil).toMatch(new RegExp(`^${sealedYear + 10}-`));

    const { body: signed } = await downloadPdf(ctx, parties.owner, body.id).expect(200);
    expect(sha256(signed as Buffer)).toBe(body.signedSha256);
    const { body: original } = await downloadPdf(ctx, parties.owner, body.id, 'ORIGINAL').expect(
      200,
    );
    expect(sha256(original as Buffer)).toBe(body.sha256);
    const pages = async (pdf: Buffer) => (await PDFDocument.load(pdf)).getPageCount();
    expect(await pages(signed as Buffer)).toBe((await pages(original as Buffer)) + 1);
  });

  it('les contrats signés sont immuables ; rien ne se supprime (§6, MFC-07G RM-08)', async () => {
    const { id, contract } = await unsignedBooking(ctx, parties);
    await signPendingDocuments(ctx, parties, id);
    const documentId = contract.documents[0].id;
    const attempts = [
      [`UPDATE contract_documents SET "signedSha256" = repeat('0', 64) WHERE id = $1`, /scellé/],
      [`UPDATE contract_documents SET data = '{}' WHERE id = $1`, /contenu figé/],
      [`DELETE FROM contract_documents WHERE id = $1`, /suppression interdite/],
      [`DELETE FROM contract_signatures WHERE "documentId" = $1`, /ajout seul/],
      [`UPDATE contract_events SET type = 'X' WHERE "documentId" = $1`, /ajout seul/],
    ] as const;
    for (const [sql, error] of attempts) {
      await expect(ctx.dataSource.query(sql, [documentId])).rejects.toThrow(error);
    }
  });

  it('chaque consultation et téléchargement est tracé (§6, §12)', async () => {
    const { contract } = await unsignedBooking(ctx, parties);
    const documentId = contract.documents[0].id;
    await getDocument(ctx, parties.owner, documentId).expect(200);
    await downloadPdf(ctx, parties.owner, documentId).expect(200);
    const events = await ctx.dataSource.query(
      `SELECT type, "actorId", "actorRole" FROM contract_events WHERE "documentId" = $1 ORDER BY "occurredAt"`,
      [documentId],
    );
    expect(events).toEqual(
      expect.arrayContaining([
        { type: 'VIEWED', actorId: parties.owner.id, actorRole: 'OWNER' },
        { type: 'DOWNLOADED', actorId: parties.owner.id, actorRole: 'OWNER' },
      ]),
    );
  });

  it('échec d’archivage : le document reste signé, alerte, nouvelle tentative au balayage (SIG-007)', async () => {
    const { id, contract } = await unsignedBooking(ctx, parties, 2);
    const documentId = contract.documents[0].id;
    await signDocument(ctx, parties.renter, documentId);
    const storage = ctx.app.get(PrivateFileStorage);
    const spy = jest.spyOn(storage, 'save').mockRejectedValueOnce(new Error('DISK_FULL'));
    const { body } = await signDocument(ctx, parties.owner, documentId);
    spy.mockRestore();
    expect(body.status).toBe('SIGNED');
    const [alert] = await ctx.dataSource.query(
      `SELECT result FROM security_events WHERE type = 'CONTRACT_ARCHIVING_FAILED'`,
    );
    expect(alert.result).toBe('FAILURE');
    await act(ctx, parties.owner, id, 'check-in', { mileageKm: 1, fuelLevelPercent: 50 }).expect(
      200,
    );

    const { body: sweep } = await adminAction(ctx, parties.admin, 'maintenance/sweep').expect(200);
    expect(sweep.archived).toBe(1);
    expect((await getDocument(ctx, parties.renter, documentId).expect(200)).body.status).toBe(
      'ARCHIVED',
    );
  });
});
