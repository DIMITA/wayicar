import { bearer, RegisteredAccount } from './support/accounts';
import {
  bookableVehicle,
  confirmedBooking,
  getBooking,
  handover,
  inHours,
  readyRenter,
  subjectsOf,
} from './support/bookings';
import { disputeIdOf, partyAction, staffAction } from './support/disputes';
import { jpegPhoto } from './support/inspections';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, verifiedOwner } from './support/vehicles';

const PDF = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << >>\n%%EOF\n');

describe('MFC-11A Création et qualification, MFC-11B Preuves', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let vehicleId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.scheduler.clear();
    ctx.clock.reset();
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin, { depositAmount: 100_000 });
  });
  afterAll(() => ctx.app.close());

  const parties = () => ({ renter, owner });

  const completed = async (damage?: string) => {
    const { id } = (await confirmedBooking(
      ctx,
      { renter, owner, admin },
      { vehicleId, startAt: inHours(ctx, 2), endAt: inHours(ctx, 50) },
    )) as { id: string };
    await handover(ctx, 'check-in', parties(), id, { mileageKm: 85_000, fuelLevelPercent: 75 });
    await handover(
      ctx,
      'check-out',
      parties(),
      id,
      { mileageKm: 85_400, fuelLevelPercent: 75 },
      { damage },
    );
    return id;
  };

  const open = (account: RegisteredAccount, body: Record<string, unknown>) =>
    ctx.http().post('/disputes').set(bearer(account.accessToken)).send(body);

  const upload = (
    account: RegisteredAccount,
    id: string,
    kind: string,
    file: Buffer = jpegPhoto(),
    filename = 'photo.jpg',
  ) =>
    ctx
      .http()
      .post(`/disputes/${id}/evidence`)
      .set(bearer(account.accessToken))
      .field('kind', kind)
      .attach('file', file, { filename });

  const detail = (account: RegisteredAccount, id: string) =>
    ctx.http().get(`/disputes/${id}`).set(bearer(account.accessToken));

  describe('critère : chaque litige reçoit un identifiant unique et est qualifié (MFC-11A §11)', () => {
    it('le propriétaire ouvre un litige : dossier qualifié, SLA démarré, pièces de la plateforme jointes', async () => {
      const bookingId = await completed();
      const { body } = await open(owner, {
        bookingId,
        category: 'LATE_RETURN',
        description: 'Le véhicule est revenu avec trois heures de retard sans prévenir.',
        claimedAmount: 15_000,
      }).expect(201);
      expect(body).toMatchObject({
        reference: expect.stringMatching(/^LIT-[A-Z2-9]{6}$/),
        bookingId,
        status: 'OPEN',
        category: 'LATE_RETURN',
        severity: 'LOW',
        priority: 'LOW',
        autoQualified: true,
        claimedAmount: 15_000,
        depositAmount: 100_000,
        openedByMe: true,
        myRole: 'OWNER',
        actions: ['ADD_EVIDENCE', 'MESSAGE'],
      });
      const sla = new Date(body.slaDueAt as string).getTime() - ctx.clock.now().getTime();
      expect(Math.abs(sla - 120 * 3_600_000)).toBeLessThan(5_000);
      expect(
        (body.evidence as { kind: string; status: string }[]).map((item) => item.kind).sort(),
      ).toEqual(['CONTRACT', 'INSPECTION', 'INSPECTION', 'PAYMENT']);
      expect(body.timeline).toEqual([
        expect.objectContaining({ type: 'OPENED', actorRole: 'OWNER' }),
      ]);
      const { body: booking } = await getBooking(ctx, renter, bookingId).expect(200);
      expect(booking).toMatchObject({ status: 'DISPUTED', deposit: { status: 'HELD' } });
      expect(subjectsOf(ctx, renter)).toContain('Litige ouvert');
    });

    it('fraude : la qualification attend l’équipe, puis le SLA démarre à la qualification', async () => {
      const bookingId = await completed();
      const { body } = await open(renter, {
        bookingId,
        category: 'FRAUD',
        description: 'Le propriétaire m’a demandé un paiement hors application.',
      }).expect(201);
      expect(body).toMatchObject({ status: 'TO_QUALIFY', priority: 'URGENT', slaDueAt: null });
      const support = await staff(ctx, 'SUPPORT');
      await staffAction(ctx, support, body.id as string, 'assign').expect(409);
      const { body: qualified } = await staffAction(ctx, support, body.id as string, 'qualify', {
        category: 'BEHAVIOUR',
        severity: 'HIGH',
      }).expect(200);
      expect(qualified).toMatchObject({ status: 'OPEN', category: 'BEHAVIOUR', priority: 'HIGH' });
      expect(qualified.slaDueAt).not.toBeNull();
      expect(qualified.timeline).toContainEqual(
        expect.objectContaining({
          type: 'QUALIFIED',
          details: expect.objectContaining({
            before: { category: 'FRAUD', severity: 'CRITICAL', priority: 'URGENT' },
          }),
        }),
      );
    });

    it('la contestation des frais du retour ouvre le dossier avec le montant réclamé', async () => {
      const bookingId = await completed('Rayure profonde sur le pare-chocs arrière');
      const id = await disputeIdOf(ctx, admin, bookingId);
      const { body } = await detail(renter, id).expect(200);
      expect(body).toMatchObject({
        source: 'RETURN_CLAIM',
        category: 'DAMAGE',
        claimedAmount: 30_000,
        status: 'OPEN',
        openedByRole: 'RENTER',
      });
    });
  });

  describe('cas d’erreur (MFC-11A §8)', () => {
    it('refuse une catégorie inconnue, une description vide ou trop longue, un montant hors plafond', async () => {
      const bookingId = await completed();
      const base = { bookingId, category: 'DAMAGE', description: 'Rayure sur la portière avant.' };
      const codes = await Promise.all(
        [
          { ...base, category: 'WEATHER' },
          { ...base, description: 'Rayure' },
          { ...base, description: 'a'.repeat(2001) },
          { ...base, claimedAmount: 5_000_001 },
        ].map(async (body) => (await open(owner, body).expect(422)).body.code as string),
      );
      expect(codes).toEqual([
        'DISPUTE_CATEGORY_UNKNOWN',
        'DISPUTE_DESCRIPTION_REQUIRED',
        'DISPUTE_DESCRIPTION_TOO_LONG',
        'DISPUTE_AMOUNT_TOO_HIGH',
      ]);
      const { body: booking } = await getBooking(ctx, owner, bookingId).expect(200);
      expect(booking.status).toBe('COMPLETED');
    });

    it('un seul dossier actif par réservation ; délai dépassé ; personne extérieure', async () => {
      const bookingId = await completed();
      const body = { bookingId, category: 'DAMAGE', description: 'Rayure sur la portière avant.' };
      await open(owner, body).expect(201);
      const again = await open(renter, { ...body, category: 'PAYMENT' }).expect(409);
      expect(again.body.code).toBe('DISPUTE_ALREADY_OPEN');
      const outsider = await readyRenter(ctx, admin);
      await open(outsider, { ...body, category: 'PAYMENT' }).expect(404);

      const late = await completed();
      ctx.clock.advanceHours(49);
      const closed = await open(owner, { ...body, bookingId: late }).expect(409);
      expect(closed.body.code).toBe('DISPUTE_WINDOW_CLOSED');
    });

    it('l’équipe ouvre un dossier pour une partie, sans délai de contestation', async () => {
      const bookingId = await completed();
      ctx.clock.advanceHours(47);
      const support = await staff(ctx, 'SUPPORT');
      const { body } = await open(support, {
        bookingId,
        category: 'NOT_AS_DESCRIBED',
        description: 'Signalé par téléphone : climatisation en panne pendant toute la location.',
      }).expect(201);
      expect(body).toMatchObject({ openedByRole: 'SUPPORT', status: 'OPEN' });
      const { body: mine } = await ctx.http().get('/me/disputes').set(asUser(renter)).expect(200);
      expect(mine.items).toMatchObject([{ id: body.id, myRole: 'RENTER' }]);
    });
  });

  describe('critère : preuves rattachées, intègres, accès contrôlés (MFC-11B §11)', () => {
    const openDamage = async () => {
      const bookingId = await completed();
      const { body } = await open(owner, {
        bookingId,
        category: 'DAMAGE',
        description: 'Rétroviseur droit cassé au retour.',
        claimedAmount: 45_000,
      }).expect(201);
      return body.id as string;
    };

    it('une photo ajoutée est horodatée, chiffrée, avec son empreinte ; sa lecture est journalisée', async () => {
      const id = await openDamage();
      const photo = jpegPhoto();
      const { body: evidence } = await upload(owner, id, 'PHOTO', photo).expect(201);
      expect(evidence).toMatchObject({
        kind: 'PHOTO',
        source: 'UPLOAD',
        status: 'PENDING',
        mime: 'image/jpeg',
        sha256: expect.stringMatching(/^[0-9a-f]{64}$/),
        mine: true,
      });
      const file = await ctx
        .http()
        .get(evidence.url as string)
        .set(bearer(renter.accessToken))
        .buffer(true)
        .expect(200);
      expect(Buffer.compare(file.body as Buffer, photo)).toBe(0);
      const outsider = await readyRenter(ctx, admin);
      const denied = await ctx
        .http()
        .get(evidence.url as string)
        .set(bearer(outsider.accessToken))
        .expect(403);
      expect(denied.body.code).toBe('DISPUTE_FORBIDDEN');
      const { body: journal } = await ctx
        .http()
        .get(`/admin/disputes/${id}/journal`)
        .set(bearer(admin.accessToken))
        .expect(200);
      expect((journal.items as { type: string }[]).map((event) => event.type)).toEqual(
        expect.arrayContaining(['EVIDENCE_ADDED', 'EVIDENCE_VIEWED']),
      );
    });

    it('refuse un doublon, un format non pris en charge ou contraire au type annoncé', async () => {
      const id = await openDamage();
      const photo = jpegPhoto(1200, 900);
      await upload(owner, id, 'PHOTO', photo).expect(201);
      expect((await upload(renter, id, 'PHOTO', photo).expect(409)).body.code).toBe(
        'DISPUTE_EVIDENCE_DUPLICATE',
      );
      expect((await upload(owner, id, 'PHOTO', PDF, 'devis.pdf').expect(422)).body.code).toBe(
        'DISPUTE_EVIDENCE_FORMAT_MISMATCH',
      );
      expect(
        (await upload(owner, id, 'INVOICE', Buffer.from('bonjour'), 'a.txt').expect(422)).body.code,
      ).toBe('DISPUTE_EVIDENCE_FORMAT_UNSUPPORTED');
      expect((await upload(owner, id, 'CONTRACT', PDF, 'contrat.pdf').expect(422)).body.code).toBe(
        'DISPUTE_EVIDENCE_KIND_INVALID',
      );
      const { body: quote } = await upload(owner, id, 'INVOICE', PDF, 'devis.pdf').expect(201);
      expect(quote).toMatchObject({ kind: 'INVOICE', mime: 'application/pdf' });
    });

    it('Idempotency-Key : un envoi répété ne crée pas de seconde pièce', async () => {
      const id = await openDamage();
      const photo = jpegPhoto(1300, 1000);
      const send = () => upload(owner, id, 'PHOTO', photo).set('Idempotency-Key', `evidence-${id}`);
      const first = await send().expect(201);
      const second = await send().expect(201);
      expect(second.body.id).toBe(first.body.id);
    });

    it('validée, une pièce devient immuable ; seul son auteur retire une pièce en attente', async () => {
      const id = await openDamage();
      const { body: kept } = await upload(owner, id, 'PHOTO', jpegPhoto(1400, 1000)).expect(201);
      const { body: other } = await upload(owner, id, 'PHOTO', jpegPhoto(1500, 1000)).expect(201);
      const support = await staff(ctx, 'SUPPORT');
      const { body: validated } = await staffAction(
        ctx,
        support,
        id,
        `evidence/${kept.id}/validate`,
      ).expect(200);
      expect(validated.status).toBe('VALIDATED');
      await staffAction(ctx, support, id, `evidence/${kept.id}/validate`).expect(409);
      const remove = (account: RegisteredAccount, evidenceId: string) =>
        ctx
          .http()
          .delete(`/disputes/${id}/evidence/${evidenceId}`)
          .set(bearer(account.accessToken));
      expect((await remove(owner, kept.id as string).expect(409)).body.code).toBe(
        'DISPUTE_EVIDENCE_IMMUTABLE',
      );
      expect((await remove(renter, other.id as string).expect(403)).body.code).toBe(
        'DISPUTE_EVIDENCE_NOT_OWNER',
      );
      await remove(owner, other.id as string).expect(204);
      const { body } = await detail(renter, id).expect(200);
      expect((body.evidence as { id: string }[]).map((item) => item.id)).not.toContain(other.id);
      const { body: staffView } = await ctx
        .http()
        .get(`/admin/disputes/${id}`)
        .set(bearer(admin.accessToken))
        .expect(200);
      expect(staffView.evidence).toContainEqual(
        expect.objectContaining({ id: other.id, status: 'DELETED' }),
      );
    });

    it('une pièce rejetée est remplacée par une nouvelle version', async () => {
      const id = await openDamage();
      const { body: blurry } = await upload(owner, id, 'PHOTO', jpegPhoto(1600, 900)).expect(201);
      await staffAction(ctx, admin, id, `evidence/${blurry.id}/reject`, {
        reason: 'Photo floue, le rétroviseur n’est pas visible.',
      }).expect(200);
      const { body: sharp } = await ctx
        .http()
        .post(`/disputes/${id}/evidence`)
        .set(bearer(owner.accessToken))
        .field('kind', 'PHOTO')
        .field('replacesId', blurry.id as string)
        .attach('file', jpegPhoto(1700, 900), { filename: 'photo.jpg' })
        .expect(201);
      expect(sharp.replacesId).toBe(blurry.id);
    });

    it('la suppression définitive est réservée à l’administration', async () => {
      const id = await openDamage();
      const { body: evidence } = await upload(renter, id, 'PHOTO', jpegPhoto(1800, 900)).expect(
        201,
      );
      const support = await staff(ctx, 'SUPPORT');
      const purge = (account: RegisteredAccount) =>
        ctx
          .http()
          .delete(`/admin/disputes/${id}/evidence/${evidence.id}`)
          .set(bearer(account.accessToken))
          .send({ reason: 'Photo d’une personne sans rapport avec le litige.' });
      expect((await purge(support).expect(403)).body.code).toBe('DISPUTE_ADMIN_ONLY');
      await purge(admin).expect(204);
      const gone = await ctx
        .http()
        .get(evidence.url as string)
        .set(bearer(admin.accessToken))
        .expect(410);
      expect(gone.body.code).toBe('DISPUTE_EVIDENCE_UNAVAILABLE');
    });

    it('après la recommandation, le dossier n’accepte plus de pièces', async () => {
      const id = await openDamage();
      await staffAction(ctx, admin, id, 'assign').expect(200);
      await staffAction(ctx, admin, id, 'recommend', {
        type: 'PARTIAL_RETENTION',
        ownerCompensation: 45_000,
        reason: 'Devis du garagiste cohérent avec les photos du retour.',
      }).expect(200);
      const late = await upload(renter, id, 'PHOTO', jpegPhoto(1900, 900)).expect(409);
      expect(late.body.code).toBe('DISPUTE_CLOSED_FOR_EVIDENCE');
      const { body } = await detail(renter, id).expect(200);
      expect(body.actions).toEqual(['MESSAGE']);
      expect(body.recommendation).toBeUndefined();
      await partyAction(ctx, renter, id, 'accept').expect(409);
    });
  });
});
