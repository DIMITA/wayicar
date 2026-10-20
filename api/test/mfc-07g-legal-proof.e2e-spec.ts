import { bearer, RegisteredAccount } from './support/accounts';
import {
  adminAction,
  ContractParties,
  contractParties,
  documentAction,
  requestSignatureCode,
  signPendingDocuments,
  unsignedBooking,
} from './support/contracts';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

describe('MFC-07G Conformité juridique, valeur probante et gestion des preuves', () => {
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

  const proof = (account: RegisteredAccount, documentId: string) =>
    ctx
      .http()
      .get(`/contracts/documents/${documentId}/proof`)
      .set(bearer(account.accessToken))
      .expect(200);

  async function signedDocument() {
    const { id, contract } = await unsignedBooking(ctx, parties);
    await signPendingDocuments(ctx, parties, id);
    return contract.documents[0];
  }

  it('CA-01, CA-03 : dossier de preuve unique, chaque signature reliée à son signataire et horodatée', async () => {
    const document = await signedDocument();
    const { body } = await proof(parties.renter, document.id);
    expect(body).toMatchObject({
      level: 'SIMPLIFIED',
      document: { id: document.id, number: document.number, status: 'ARCHIVED' },
      parties: { renter: { fullName: 'Awa Koné', identityVerified: true } },
      integrity: { algorithm: 'SHA-256', presentedSha256: document.sha256 },
    });
    expect(body.integrity.signedSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(body.signatures).toHaveLength(2);
    for (const signature of body.signatures) {
      expect(signature).toMatchObject({ level: 'SIMPLE', authenticationMethod: 'SMS_OTP' });
      expect(signature.signedAt).toBeDefined();
      expect(signature.ipMasked).toBeUndefined();
    }
    expect(body.timestamps.sealedAt).not.toBeNull();
  });

  it('CA-07, RM-05 : données techniques détaillées réservées à l’administration', async () => {
    const document = await signedDocument();
    const { body: support } = await proof(await staff(ctx, 'SUPPORT'), document.id);
    expect(support.level).toBe('SIMPLIFIED');
    expect(support.signatures[0].phoneMasked).toBeUndefined();
    const { body: admin } = await proof(parties.admin, document.id);
    expect(admin.level).toBe('DETAILED');
    expect(admin.signatures[0]).toEqual(
      expect.objectContaining({
        signerId: parties.renter.id,
        phoneMasked: expect.stringContaining('**'),
        consentText: expect.stringContaining(document.sha256),
      }),
    );
    expect(admin.events.map((e: { type: string }) => e.type)).toEqual(
      expect.arrayContaining([
        'GENERATED',
        'SIGNATURE_CODE_SENT',
        'SIGNED',
        'FULLY_SIGNED',
        'ARCHIVED',
      ]),
    );
  });

  it('CA-02, RM-04 : l’empreinte est recalculée et comparée à l’empreinte archivée', async () => {
    const document = await signedDocument();
    const { body } = await ctx
      .http()
      .get(`/contracts/documents/${document.id}/integrity`)
      .set(bearer(parties.owner.accessToken))
      .expect(200);
    expect(body).toMatchObject({
      status: 'VALID',
      original: { sha256: document.sha256, status: 'VALID' },
      signed: { status: 'VALID' },
    });
  });

  it('CA-04, CA-08, RM-09 : export tracé avec auteur, date et motif, contenu complet', async () => {
    const document = await signedDocument();
    const support = await staff(ctx, 'SUPPORT');
    await adminAction(ctx, support, `documents/${document.id}/proof/export`, {
      reason: 'Litige',
    }).expect(403);
    await adminAction(ctx, parties.admin, `documents/${document.id}/proof/export`).expect(400);
    const { body } = await adminAction(
      ctx,
      parties.admin,
      `documents/${document.id}/proof/export`,
      {
        reason: 'Demande d’un huissier',
      },
    ).expect(200);
    expect(body).toMatchObject({
      exportedBy: parties.admin.id,
      reason: 'Demande d’un huissier',
      level: 'DETAILED',
      document: { id: document.id },
    });
    expect(body.signatures).toHaveLength(2);
    expect(body.events.length).toBeGreaterThan(0);
    const [event] = await ctx.dataSource.query(
      `SELECT metadata FROM security_events WHERE type = 'CONTRACT_PROOF_EXPORTED'`,
    );
    expect(event.metadata).toMatchObject({
      documentId: document.id,
      reason: 'Demande d’un huissier',
    });
    const { body: again } = await adminAction(
      ctx,
      parties.admin,
      `documents/${document.id}/proof/export`,
      { reason: 'Audit' },
    ).expect(200);
    expect(again.events.map((e: { type: string }) => e.type)).toContain('PROOF_EXPORTED');
  });

  it('RM-07 : les échecs d’authentification sont journalisés sans le code saisi', async () => {
    const { contract } = await unsignedBooking(ctx, parties);
    const [document] = contract.documents;
    await requestSignatureCode(ctx, parties.owner, document.id);
    await documentAction(ctx, parties.owner, document.id, 'sign', {
      documentSha256: document.sha256,
      consent: true,
      code: '123123',
    }).expect(400);
    const { body } = await proof(parties.admin, document.id);
    const failure = body.events.find((e: { type: string }) => e.type === 'SIGNATURE_FAILED');
    expect(failure).toMatchObject({
      actorId: parties.owner.id,
      details: { reason: 'OTP_INVALID' },
    });
    const rows = await ctx.dataSource.query(
      `SELECT details::text AS details FROM contract_events UNION ALL SELECT metadata::text FROM security_events`,
    );
    const logged = rows.map((row: { details: string }) => row.details).join('\n');
    expect(logged).not.toContain('123123');
    expect(logged).not.toContain(parties.owner.phone);
  });
});
