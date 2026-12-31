import { createHash } from 'node:crypto';
import { bearer, registerAccount } from './support/accounts';
import {
  act,
  confirmedBooking,
  inHours,
  MOBILE_MONEY,
  requestBooking,
  simulate,
  subjectsOf,
} from './support/bookings';
import {
  adminAction,
  ContractParties,
  contractParties,
  getContract,
  getDocument,
  signPendingDocuments,
  unsignedBooking,
} from './support/contracts';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { setPricing } from './support/vehicles';

const sha256 = (content: Buffer) => createHash('sha256').update(content).digest('hex');

describe('MFC-07A Génération automatique des contrats', () => {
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

  it('le contrat est généré automatiquement à la confirmation, prêt à signer (§5, §12)', async () => {
    const { id, contract } = await unsignedBooking(ctx, parties);
    expect(contract.number).toMatch(/^CT-[A-Z0-9]{8}$/);
    expect(contract.status).toBe('TO_SIGN');
    expect(contract.fullySigned).toBe(false);
    expect(contract.documents).toHaveLength(1);
    const [document] = contract.documents;
    expect(document).toMatchObject({
      kind: 'CONTRACT',
      sequence: 0,
      version: 1,
      number: contract.number,
      status: 'TO_SIGN',
      bookingId: id,
      generationReason: 'BOOKING_CONFIRMED',
      awaiting: ['RENTER', 'OWNER'],
    });
    expect(document.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(document.actions).toEqual(expect.arrayContaining(['SIGN', 'REFUSE', 'DOWNLOAD']));
    expect(subjectsOf(ctx, parties.renter)).toContain('Contrat à signer');
    expect(subjectsOf(ctx, parties.owner)).toContain('Contrat à signer');
  });

  it('rédige en anglais quand les deux parties ont choisi cette langue', async () => {
    for (const { accessToken } of [parties.renter, parties.owner]) {
      const change = ctx.http().patch('/me/settings').set(bearer(accessToken));
      await change.send({ language: 'en' }).expect(200);
    }
    const { contract } = await unsignedBooking(ctx, parties);
    expect(contract.documents[0]).toMatchObject({ language: 'en' });
    const { body } = await getDocument(ctx, parties.owner, contract.documents[0].id).expect(200);
    expect(body.title).toContain('Vehicle rental agreement');
    expect(JSON.stringify(body.sections)).toContain('Driving licence number ending in 8899');
  });

  it('fusionne les données de la réservation, du véhicule et des parties (§4, RG-DOC-01)', async () => {
    const { contract } = await unsignedBooking(ctx, parties);
    const { body } = await getDocument(ctx, parties.owner, contract.documents[0].id).expect(200);
    const text = (body.sections as { title: string; body: string }[])
      .map((section) => `${section.title}\n${section.body}`)
      .join('\n');
    expect(text).toContain('Awa Koné');
    expect(text).toContain('Carte nationale d’identité (BJ) n° se terminant par 7890');
    expect(text).toContain('Permis de conduire n° se terminant par 8899, catégorie(s) B');
    expect(text).not.toContain('BJ-1234567890');
    expect(text).toContain(contract.number);
    expect(text).toMatch(/Total payé via Wayicar : [\d\u00a0]+FCFA/);
    expect(body.title).toContain('à faire valider par un juriste');
    expect(text).toContain('n’a pas encore été validé par un juriste');
    expect(body.versions).toHaveLength(1);
  });

  it('le document est téléchargeable en PDF, identique à son empreinte (§12)', async () => {
    const { contract } = await unsignedBooking(ctx, parties);
    const [document] = contract.documents;
    const response = await ctx
      .http()
      .get(`/contracts/documents/${document.id}/pdf`)
      .set(bearer(parties.renter.accessToken))
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(response.headers['content-type']).toContain('application/pdf');
    expect(response.headers['content-disposition']).toContain(`${document.number}-v1.pdf`);
    const content = response.body as Buffer;
    expect(content.subarray(0, 5).toString()).toBe('%PDF-');
    expect(sha256(content)).toBe(document.sha256);
  });

  it('pas de contrat avant le paiement (§6 « réservation confirmée »)', async () => {
    const { body: booking } = await requestBooking(ctx, parties.renter, {
      vehicleId: parties.vehicleId,
      startAt: inHours(ctx, 30),
      endAt: inHours(ctx, 78),
    }).expect(201);
    const { body } = await getContract(ctx, parties.renter, booking.id).expect(404);
    expect(body.code).toBe('CONTRACT_NOT_AVAILABLE');
  });

  it('le contrat est en lecture seule : un changement de tarif ne le modifie pas (§6)', async () => {
    const { contract } = await unsignedBooking(ctx, parties);
    await setPricing(ctx, parties.owner, parties.vehicleId, { dailyPrice: 90_000 }).expect(200);
    const { body } = await getContract(
      ctx,
      parties.renter,
      contract.documents[0].bookingId as string,
    );
    expect(body.documents[0].sha256).toBe(contract.documents[0].sha256);
    await expect(
      ctx.dataSource.query(
        `UPDATE contract_documents SET "sha256" = repeat('0', 64) WHERE id = $1`,
        [contract.documents[0].id],
      ),
    ).rejects.toThrow(/contenu figé/);
  });

  it('un tiers n’a pas accès au contrat ; la tentative est journalisée', async () => {
    const { id, contract } = await unsignedBooking(ctx, parties);
    const stranger = await registerAccount(ctx);
    expect((await getContract(ctx, stranger, id).expect(404)).body.code).toBe('CONTRACT_NOT_FOUND');
    await getDocument(ctx, stranger, contract.documents[0].id).expect(404);
    const [{ count }] = await ctx.dataSource.query(
      `SELECT count(*)::int AS count FROM security_events WHERE type = 'CONTRACT_ACCESS_DENIED' AND "userId" = $1`,
      [stranger.id],
    );
    expect(count).toBe(2);
  });

  describe('versions (§6 « chaque version possède un identifiant et un horodatage »)', () => {
    it('l’administration régénère un contrat non signé : nouvelle version, l’ancienne est obsolète', async () => {
      const { contract } = await unsignedBooking(ctx, parties);
      const [first] = contract.documents;
      ctx.messages.clear();
      const { body } = await adminAction(ctx, parties.admin, `documents/${first.id}/regenerate`, {
        reason: 'Correction des données',
      }).expect(200);
      expect(body).toMatchObject({
        version: 2,
        status: 'TO_SIGN',
        generationReason: 'ADMIN_REGENERATED',
      });
      expect(
        body.versions.map((v: { version: number; status: string }) => [v.version, v.status]),
      ).toEqual([
        [2, 'TO_SIGN'],
        [1, 'SUPERSEDED'],
      ]);
      expect(subjectsOf(ctx, parties.renter)).toContain('Nouvelle version du contrat');
    });

    it('régénération réservée à l’administration ; jamais sur un contrat signé', async () => {
      const { id, contract } = await unsignedBooking(ctx, parties);
      const support = await staff(ctx, 'SUPPORT');
      await adminAction(ctx, support, `documents/${contract.documents[0].id}/regenerate`, {
        reason: 'Essai',
      }).expect(403);
      await signPendingDocuments(ctx, parties, id);
      const { body } = await adminAction(
        ctx,
        parties.admin,
        `documents/${contract.documents[0].id}/regenerate`,
        { reason: 'Essai' },
      ).expect(409);
      expect(body.code).toBe('CONTRACT_ALREADY_SIGNED');
    });

    it('une modification avant signature produit une nouvelle version, pas un avenant (MFC-07B §7)', async () => {
      const { id, contract } = await unsignedBooking(ctx, parties, 48);
      const { body: change } = await act(ctx, parties.renter, id, 'changes', {
        endAt: inHours(ctx, 120),
      }).expect(201);
      await act(ctx, parties.owner, id, `changes/${change.id}/accept`).expect(200);
      const { body: payment } = await act(
        ctx,
        parties.renter,
        id,
        `changes/${change.id}/payment`,
        MOBILE_MONEY,
      ).expect(200);
      await simulate(ctx, parties.admin, payment.id, 'success').expect(200);
      const { body } = await getContract(ctx, parties.renter, id).expect(200);
      expect(body.documents).toHaveLength(1);
      expect(body.documents[0]).toMatchObject({
        kind: 'CONTRACT',
        version: 2,
        status: 'TO_SIGN',
        generationReason: 'BOOKING_CHANGED',
      });
      expect(body.documents[0].sha256).not.toBe(contract.documents[0].sha256);
    });
  });

  it('échec de génération (modèle indisponible) : la confirmation aboutit, le balayage rattrape (§8)', async () => {
    await unsignedBooking(ctx, parties);
    const asAdmin = bearer(parties.admin.accessToken);
    const { body: published } = await ctx
      .http()
      .get('/admin/contract-templates?type=RENTAL&status=PUBLISHED')
      .set(asAdmin)
      .expect(200);
    await ctx
      .http()
      .post(`/admin/contract-templates/${published[0].id}/retire`)
      .set(asAdmin)
      .expect(200);

    const booking = await confirmedBooking(
      ctx,
      parties,
      { vehicleId: parties.vehicleId, startAt: inHours(ctx, 200), endAt: inHours(ctx, 248) },
      { signContract: false },
    );
    expect(booking.status).toBe('CONFIRMED');
    const { body: failure } = await getContract(ctx, parties.renter, booking.id).expect(503);
    expect(failure.code).toBe('CONTRACT_GENERATION_FAILED');
    const [{ count }] = await ctx.dataSource.query(
      `SELECT count(*)::int AS count FROM security_events WHERE type = 'CONTRACT_GENERATION_FAILED'`,
    );
    expect(count).toBe(1);

    const { body: draft } = await ctx
      .http()
      .post('/admin/contract-templates')
      .set(asAdmin)
      .send({ fromTemplateId: published[0].id })
      .expect(201);
    await ctx.http().post(`/admin/contract-templates/${draft.id}/submit`).set(asAdmin).expect(200);
    await ctx.http().post(`/admin/contract-templates/${draft.id}/publish`).set(asAdmin).expect(200);
    const { body: sweep } = await adminAction(ctx, parties.admin, 'maintenance/sweep').expect(200);
    expect(sweep.generated).toBe(1);
    const { body: contract } = await getContract(ctx, parties.renter, booking.id).expect(200);
    expect(contract.documents[0].status).toBe('TO_SIGN');
  });
});
