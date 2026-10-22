import { act, getBooking, HOUR, subjectsOf } from './support/bookings';
import {
  adminAction,
  ContractParties,
  ContractBody,
  contractParties,
  DocumentBody,
  documentAction,
  getContract,
  getDocument,
  requestSignatureCode,
  signDocument,
  unsignedBooking,
} from './support/contracts';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

const readings = { mileageKm: 85_000, fuelLevelPercent: 75 };

describe('MFC-07B Signature électronique', () => {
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

  const firstDocument = async (bookingId: string): Promise<DocumentBody> =>
    ((await getContract(ctx, parties.renter, bookingId).expect(200)).body as ContractBody)
      .documents[0];

  it('signature des deux parties, horodatée, puis contrat scellé et archivé (§6, §14)', async () => {
    const { id, contract } = await unsignedBooking(ctx, parties);
    const [document] = contract.documents;

    const { body: partial } = await signDocument(ctx, parties.renter, document.id);
    expect(partial.status).toBe('PARTIALLY_SIGNED');
    expect(partial.awaiting).toEqual(['OWNER']);
    expect(partial.signatures).toEqual([
      expect.objectContaining({ party: 'RENTER', signerName: 'Awa Koné' }),
    ]);
    expect(subjectsOf(ctx, parties.owner)).toContain('Contrat signé par le locataire');

    const { body: signed } = await signDocument(ctx, parties.owner, document.id);
    expect(signed.status).toBe('ARCHIVED');
    expect(signed.signedAt).not.toBeNull();
    expect(signed.sealedAt).not.toBeNull();
    expect(signed.signedSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(signed.signatures.map((s: { party: string }) => s.party)).toEqual(['RENTER', 'OWNER']);
    expect(subjectsOf(ctx, parties.renter)).toContain('Contrat signé');
    expect(subjectsOf(ctx, parties.owner)).toContain('Contrat signé');

    const { body: view } = await getContract(ctx, parties.owner, id).expect(200);
    expect(view.fullySigned).toBe(true);
  });

  it('le détail donne le texte exact du consentement et l’exigence du code SMS', async () => {
    const { contract } = await unsignedBooking(ctx, parties);
    const { body: document } = await getDocument(
      ctx,
      parties.renter,
      contract.documents[0].id,
    ).expect(200);
    const consentText = `J’ai lu le document ${document.number} (version ${document.version}, empreinte SHA-256 ${document.sha256}) et j’accepte de le signer électroniquement.`;
    expect(document.signature).toEqual({ otpRequired: true, consentText });
    await signDocument(ctx, parties.renter, document.id);
    const [stored] = await ctx.dataSource.query(
      `SELECT "consentText" FROM contract_signatures WHERE "documentId" = $1`,
      [document.id],
    );
    expect(stored.consentText).toBe(consentText);
  });

  it('le départ exige le contrat signé par les deux parties (MFC-05F)', async () => {
    const { id, contract } = await unsignedBooking(ctx, parties, 2);
    const { body } = await act(ctx, parties.owner, id, 'check-in', readings).expect(409);
    expect(body.code).toBe('CONTRACT_NOT_SIGNED');
    await signDocument(ctx, parties.renter, contract.documents[0].id);
    await act(ctx, parties.owner, id, 'check-in', readings).expect(409);
    await signDocument(ctx, parties.owner, contract.documents[0].id);
    await act(ctx, parties.owner, id, 'check-in', readings).expect(200);
  });

  it('preuve de signature : méthode, empreinte, IP et téléphone masqués (§5)', async () => {
    const { contract } = await unsignedBooking(ctx, parties);
    const [document] = contract.documents;
    await signDocument(ctx, parties.renter, document.id);
    const [signature] = await ctx.dataSource.query(
      `SELECT * FROM contract_signatures WHERE "documentId" = $1`,
      [document.id],
    );
    expect(signature).toMatchObject({
      party: 'RENTER',
      signerId: parties.renter.id,
      level: 'SIMPLE',
      authenticationMethod: 'SMS_OTP',
      documentSha256: document.sha256,
    });
    expect(signature.otpVerifiedAt).not.toBeNull();
    expect(signature.phoneMasked).toContain('**');
    expect(signature.phoneMasked).not.toContain(parties.renter.phone.slice(-6));
    expect(signature.consentText).toContain(document.sha256);
    expect(signature.ipMasked === null || /\*/.test(signature.ipMasked)).toBe(true);
  });

  describe('cas d’erreur (§10)', () => {
    it('SIG-001 : code incorrect refusé et journalisé ; code absent refusé', async () => {
      const { contract } = await unsignedBooking(ctx, parties);
      const [document] = contract.documents;
      await requestSignatureCode(ctx, parties.renter, document.id);
      const { body: wrong } = await documentAction(ctx, parties.renter, document.id, 'sign', {
        documentSha256: document.sha256,
        consent: true,
        code: '000000',
      }).expect(400);
      expect(wrong.code).toBe('OTP_INVALID');
      const { body: missing } = await documentAction(ctx, parties.renter, document.id, 'sign', {
        documentSha256: document.sha256,
        consent: true,
      }).expect(422);
      expect(missing.code).toBe('CONTRACT_SIGNATURE_CODE_REQUIRED');
      const events = await ctx.dataSource.query(
        `SELECT type, result, metadata FROM security_events WHERE type = 'CONTRACT_SIGNATURE_FAILED'`,
      );
      expect(events).toHaveLength(2);
      expect(events[0].result).toBe('FAILURE');
      expect(JSON.stringify(events)).not.toContain('000000');
    });

    it('un code demandé pour un document ne signe pas un autre document', async () => {
      const first = await unsignedBooking(ctx, parties);
      const second = await unsignedBooking(ctx, parties, 120);
      const code = await requestSignatureCode(ctx, parties.renter, first.contract.documents[0].id);
      const target = second.contract.documents[0];
      const { body } = await documentAction(ctx, parties.renter, target.id, 'sign', {
        documentSha256: target.sha256,
        consent: true,
        code,
      }).expect(400);
      expect(body.code).toBe('OTP_INVALID');
    });

    it('consentement explicite et version consultée exigés', async () => {
      const { contract } = await unsignedBooking(ctx, parties);
      const [document] = contract.documents;
      const code = await requestSignatureCode(ctx, parties.renter, document.id);
      const sign = (body: Record<string, unknown>) =>
        documentAction(ctx, parties.renter, document.id, 'sign', {
          documentSha256: document.sha256,
          consent: true,
          code,
          ...body,
        });
      expect((await sign({ consent: false }).expect(422)).body.code).toBe(
        'CONTRACT_CONSENT_REQUIRED',
      );
      expect((await sign({ documentSha256: 'f'.repeat(64) }).expect(409)).body.code).toBe(
        'CONTRACT_DOCUMENT_MISMATCH',
      );
      await sign({}).expect(200);
      expect((await signDocument(ctx, parties.renter, document.id, 409)).body.code).toBe(
        'CONTRACT_ALREADY_SIGNED',
      );
    });

    it('SIG-004 : une version obsolète ne peut jamais être signée', async () => {
      const { contract } = await unsignedBooking(ctx, parties);
      const [old] = contract.documents;
      const { body: current } = await adminAction(
        ctx,
        parties.admin,
        `documents/${old.id}/regenerate`,
        {
          reason: 'Correction',
        },
      ).expect(200);
      const { body } = await signDocument(ctx, parties.renter, old.id, 409);
      expect(body.code).toBe('CONTRACT_VERSION_OBSOLETE');
      expect(body.details.activeDocumentId).toBe(current.id);
    });

    it('SIG-006 : identité non vérifiée, pas de signature', async () => {
      const { contract } = await unsignedBooking(ctx, parties);
      await ctx.dataSource.query(`UPDATE kyc_files SET status = 'SUSPENDED' WHERE "userId" = $1`, [
        parties.renter.id,
      ]);
      const { body } = await documentAction(
        ctx,
        parties.renter,
        contract.documents[0].id,
        'signature-code',
      ).expect(403);
      expect(body.code).toBe('KYC_REQUIRED');
    });

    it('seules les parties signent : le staff ne signe pas à leur place', async () => {
      const { contract } = await unsignedBooking(ctx, parties);
      const { body } = await documentAction(
        ctx,
        parties.admin,
        contract.documents[0].id,
        'signature-code',
      ).expect(403);
      expect(body.code).toBe('CONTRACT_ACTION_FORBIDDEN');
    });
  });

  describe('workflows alternatifs (§7)', () => {
    it('refus de signature : contrat refusé, parties prévenues, plus de signature possible', async () => {
      const { contract } = await unsignedBooking(ctx, parties);
      const [document] = contract.documents;
      const { body } = await documentAction(ctx, parties.owner, document.id, 'refuse', {
        reason: 'Dates à revoir',
      }).expect(200);
      expect(body).toMatchObject({
        id: document.id,
        status: 'REFUSED',
        refusalReason: 'Dates à revoir',
        refusedAt: expect.any(String),
        actions: ['DOWNLOAD'],
        sections: expect.any(Array),
        versions: [expect.objectContaining({ id: document.id, status: 'REFUSED' })],
      });
      expect(subjectsOf(ctx, parties.renter)).toContain('Signature refusée');
      expect((await signDocument(ctx, parties.renter, document.id, 409)).body.code).toBe(
        'CONTRACT_NOT_SIGNABLE',
      );
    });

    it('expiration : délai dépassé, signature refusée, nouvelle invitation par le support', async () => {
      const { contract } = await unsignedBooking(ctx, parties, 3);
      const [document] = contract.documents;
      ctx.clock.advanceHours(3 + 6 + 1);
      const { body: expired } = await getDocument(ctx, parties.renter, document.id).expect(200);
      expect(expired.status).toBe('EXPIRED');
      expect(subjectsOf(ctx, parties.renter)).toContain('Délai de signature dépassé');
      expect((await signDocument(ctx, parties.renter, document.id, 409)).body.code).toBe(
        'CONTRACT_SIGNATURE_EXPIRED',
      );

      const support = await staff(ctx, 'SUPPORT');
      const { body: reissued } = await adminAction(
        ctx,
        support,
        `documents/${document.id}/resend`,
        {
          reason: 'Retard du locataire',
        },
      ).expect(200);
      expect(reissued).toMatchObject({
        version: 2,
        status: 'TO_SIGN',
        generationReason: 'REISSUED',
      });
      expect(new Date(reissued.signatureDeadline).getTime()).toBeGreaterThan(
        ctx.clock.now().getTime() + HOUR,
      );
      await signDocument(ctx, parties.renter, reissued.id);
    });

    it('rappel avant expiration aux seuls signataires attendus (§12)', async () => {
      const { contract } = await unsignedBooking(ctx, parties, 30);
      await signDocument(ctx, parties.renter, contract.documents[0].id);
      ctx.messages.clear();
      const { body: early } = await adminAction(ctx, parties.admin, 'maintenance/sweep').expect(
        200,
      );
      expect(early.reminded).toBe(0);
      ctx.clock.advanceHours(30);
      const { body } = await adminAction(ctx, parties.admin, 'maintenance/sweep').expect(200);
      expect(body.reminded).toBe(1);
      expect(subjectsOf(ctx, parties.owner)).toContain('Rappel : contrat à signer');
      expect(subjectsOf(ctx, parties.renter)).not.toContain('Rappel : contrat à signer');
      const { body: again } = await adminAction(ctx, parties.admin, 'maintenance/sweep').expect(
        200,
      );
      expect(again.reminded).toBe(0);
    });

    it('annulation de la réservation : signature en attente annulée', async () => {
      const { id, contract } = await unsignedBooking(ctx, parties);
      await act(ctx, parties.renter, id, 'cancel', { reason: 'CHANGE_OF_PLANS' }).expect(200);
      const { body } = await getDocument(ctx, parties.renter, contract.documents[0].id).expect(200);
      expect(body.status).toBe('CANCELLED');
      expect((await getBooking(ctx, parties.renter, id).expect(200)).body.status).toBe('CANCELLED');
    });

    it('le support relance une invitation en attente ; l’administration annule le processus', async () => {
      const { contract } = await unsignedBooking(ctx, parties);
      const [document] = contract.documents;
      const support = await staff(ctx, 'SUPPORT');
      ctx.messages.clear();
      await adminAction(ctx, support, `documents/${document.id}/resend`, {
        reason: 'Relance',
      }).expect(200);
      expect(subjectsOf(ctx, parties.renter)).toContain('Rappel : contrat à signer');
      await adminAction(ctx, support, `documents/${document.id}/cancel`, { reason: 'x' }).expect(
        403,
      );
      const { body } = await adminAction(ctx, parties.admin, `documents/${document.id}/cancel`, {
        reason: 'Fraude suspectée',
      }).expect(200);
      expect(body.status).toBe('CANCELLED');
      expect(subjectsOf(ctx, parties.owner)).toContain('Signature annulée');
    });
  });

  it('la version active se signe aussi par l’owner en premier ; le statut reste cohérent', async () => {
    const { id } = await unsignedBooking(ctx, parties);
    const document = await firstDocument(id);
    const { body } = await signDocument(ctx, parties.owner, document.id);
    expect(body).toMatchObject({ status: 'PARTIALLY_SIGNED', awaiting: ['RENTER'] });
    expect(subjectsOf(ctx, parties.renter)).toContain('Contrat signé par le propriétaire');
  });
});
