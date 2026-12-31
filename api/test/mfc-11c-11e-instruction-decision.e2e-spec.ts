import { PaymentJob } from '../src/modules/payments/ports/payment-scheduler';
import { bearer, RegisteredAccount } from './support/accounts';
import {
  bookableVehicle,
  confirmedBooking,
  getBooking,
  handover,
  inHours,
  readyRenter,
  simulate,
  subjectsOf,
} from './support/bookings';
import { decideDispute, disputeIdOf, partyAction, staffAction } from './support/disputes';
import { staff } from './support/kyc';
import { refundsOfBooking, runPaymentJob } from './support/payments';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

const REASON = 'Photos du départ et du retour comparées, devis du carrossier joint.';

describe('MFC-11C Instruction et médiation, MFC-11D Décisions, MFC-11E Historique', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let support: RegisteredAccount;
  let vehicleId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.scheduler.clear();
    ctx.paymentScheduler.clear();
    ctx.clock.reset();
    admin = await staff(ctx, 'ADMIN');
    support = await staff(ctx, 'SUPPORT');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin, { depositAmount: 100_000 });
  });
  afterAll(() => ctx.app.close());

  const parties = () => ({ renter, owner });

  /** Location restituée puis litige ouvert par le propriétaire. */
  const disputed = async (claimedAmount = 60_000) => {
    const { id: bookingId } = (await confirmedBooking(
      ctx,
      { renter, owner, admin },
      { vehicleId, startAt: inHours(ctx, 2), endAt: inHours(ctx, 50) },
    )) as { id: string };
    await handover(ctx, 'check-in', parties(), bookingId, {
      mileageKm: 85_000,
      fuelLevelPercent: 75,
    });
    await handover(ctx, 'check-out', parties(), bookingId, {
      mileageKm: 85_400,
      fuelLevelPercent: 75,
    });
    const { body } = await ctx
      .http()
      .post('/disputes')
      .set(bearer(owner.accessToken))
      .send({
        bookingId,
        category: 'DAMAGE',
        description: 'Jante avant gauche rayée au retour.',
        claimedAmount,
      })
      .expect(201);
    return { bookingId, id: body.id as string };
  };

  const detail = (account: RegisteredAccount, id: string) =>
    ctx.http().get(`/disputes/${id}`).set(bearer(account.accessToken)).expect(200);
  const staffDetail = (id: string) =>
    ctx.http().get(`/admin/disputes/${id}`).set(bearer(admin.accessToken)).expect(200);
  const sweep = () =>
    ctx.http().post('/admin/disputes/maintenance/sweep').set(bearer(admin.accessToken)).expect(200);
  const message = (account: RegisteredAccount, id: string, body: object) =>
    ctx.http().post(`/disputes/${id}/messages`).set(bearer(account.accessToken)).send(body);

  describe('affectation (MFC-11A §5, MFC-11C §8 « conflit d’affectation »)', () => {
    it('prise en charge : instruction, parties prévenues ; une autre personne ne la reprend pas sans le dire', async () => {
      const { id } = await disputed();
      const { body } = await staffAction(ctx, support, id, 'assign').expect(200);
      expect(body).toMatchObject({ status: 'INVESTIGATING', assigneeId: support.id });
      expect(subjectsOf(ctx, renter)).toContain(`Dossier ${body.reference} pris en charge`);
      const taken = await staffAction(ctx, admin, id, 'assign').expect(409);
      expect(taken.body.code).toBe('DISPUTE_ALREADY_ASSIGNED');
      await staffAction(ctx, admin, id, 'assign', { reassign: true }).expect(200);
      const party = await staffAction(ctx, admin, id, 'assign', {
        assigneeId: owner.id,
        reassign: true,
      }).expect(422);
      expect(party.body.code).toBe('DISPUTE_ASSIGNEE_INVALID');
    });

    it('les parties n’ont pas accès au back-office', async () => {
      const { id } = await disputed();
      await staffAction(ctx, renter, id, 'assign').expect(403);
    });
  });

  describe('critère : les échanges sont tracés (MFC-11C §11)', () => {
    it('messagerie contradictoire ; note interne invisible des parties ; message trop long refusé', async () => {
      const { id } = await disputed();
      await staffAction(ctx, support, id, 'assign').expect(200);
      await message(renter, id, {
        body: 'La jante était déjà rayée au départ, voyez la photo avant gauche.',
      }).expect(201);
      await message(support, id, {
        body: 'Vérifier la photo FRONT_LEFT du départ.',
        internal: true,
      }).expect(201);
      await message(support, id, { body: 'Nous examinons les photos du départ.' }).expect(201);
      const { body: renterView } = await detail(renter, id);
      expect(
        (renterView.messages as { body: string; mine: boolean }[]).map((item) => item.body),
      ).toEqual([
        'La jante était déjà rayée au départ, voyez la photo avant gauche.',
        'Nous examinons les photos du départ.',
      ]);
      const { body: staffView } = await staffDetail(id);
      expect(staffView.messages).toHaveLength(3);
      expect(subjectsOf(ctx, owner)).toContain(
        `Nouveau message sur le dossier ${renterView.reference}`,
      );
      const long = await message(owner, id, { body: 'a'.repeat(2001) }).expect(422);
      expect(long.body.code).toBe('DISPUTE_MESSAGE_TOO_LONG');
      const outsider = await readyRenter(ctx, admin);
      await message(outsider, id, { body: 'Bonjour' }).expect(403);
    });

    it('le journal est en ajout seul (MFC-11E §6)', async () => {
      const { id } = await disputed();
      await expect(
        ctx.dataSource.query(
          `UPDATE dispute_events SET "actorRole" = 'ADMIN' WHERE "disputeId" = $1`,
          [id],
        ),
      ).rejects.toThrow('dispute_events est en ajout seul');
    });
  });

  describe('compléments, médiation, SLA et escalade (MFC-11C §6)', () => {
    it('le locataire répond au complément demandé : l’instruction reprend', async () => {
      const { id } = await disputed();
      await staffAction(ctx, support, id, 'assign').expect(200);
      const { body: waiting } = await staffAction(ctx, support, id, 'request-info', {
        from: 'RENTER',
        message: 'Envoyez une photo de la jante prise au départ.',
      }).expect(200);
      expect(waiting.status).toBe('AWAITING_INFO');
      expect(subjectsOf(ctx, renter)).toContain(
        `Dossier ${waiting.reference} : information demandée`,
      );
      const { body: renterView } = await detail(renter, id);
      expect(renterView).toMatchObject({
        infoRequest: { from: 'RENTER', expectedFromMe: true },
        actions: expect.arrayContaining(['ANSWER_INFO']),
      });
      await partyAction(ctx, owner, id, 'info-response', { body: 'Je réponds aussi.' }).expect(409);
      const { body: answered } = await partyAction(ctx, renter, id, 'info-response', {
        body: 'Photo ajoutée au dossier.',
      }).expect(200);
      expect(answered).toMatchObject({ status: 'INVESTIGATING', infoRequest: null });
    });

    it('sans réponse à l’échéance, le complément expire et l’instruction reprend', async () => {
      const { id } = await disputed();
      await staffAction(ctx, support, id, 'assign').expect(200);
      await staffAction(ctx, support, id, 'request-info', {
        from: 'BOTH',
        message: 'Précisez l’heure exacte du retour.',
        dueHours: 24,
      }).expect(200);
      ctx.clock.advanceHours(25);
      const { body } = await sweep();
      expect(body.infoExpired).toBe(1);
      const { body: view } = await staffDetail(id);
      expect(view.status).toBe('INVESTIGATING');
      expect((view.timeline as { type: string }[]).map((event) => event.type)).toContain(
        'INFO_EXPIRED',
      );
    });

    it('au-delà du SLA, le dossier est escaladé et l’administration prévenue ; la suspension le gèle', async () => {
      const { id } = await disputed(10_000);
      const { body: open } = await staffAction(ctx, support, id, 'assign').expect(200);
      expect(open.priority).toBe('NORMAL');
      await staffAction(ctx, support, id, 'suspend', {
        reason: 'En attente du rapport de l’expert.',
      }).expect(200);
      ctx.clock.advanceHours(100);
      expect((await sweep()).body.escalated).toBe(0);
      const { body: resumed } = await staffAction(ctx, support, id, 'resume').expect(200);
      expect(resumed.status).toBe('INVESTIGATING');
      ctx.clock.advanceHours(73);
      expect((await sweep()).body.escalated).toBe(1);
      const { body } = await staffDetail(id);
      expect(body).toMatchObject({ escalationLevel: 1, overdue: false });
      expect(subjectsOf(ctx, admin)).toContain(`Dossier ${body.reference} en retard`);
    });

    it('médiation ouverte : les parties en sont prévenues', async () => {
      const { id } = await disputed();
      await staffAction(ctx, support, id, 'assign').expect(200);
      const { body } = await staffAction(ctx, support, id, 'mediation').expect(200);
      expect(body.status).toBe('MEDIATION');
      expect(subjectsOf(ctx, renter)).toContain(
        `Médiation ouverte sur le dossier ${body.reference}`,
      );
    });
  });

  describe('critère : décisions motivées, opérations financières conformes (MFC-11D §11)', () => {
    const settleDeposit = async (bookingId: string) => {
      const [settlement] = await refundsOfBooking(ctx, bookingId);
      await runPaymentJob(ctx, PaymentJob.ExecuteRefund, settlement.id);
      await simulate(ctx, admin, settlement.bookingPaymentId, 'settlement').expect(200);
      return settlement;
    };

    it('retenue partielle acceptée par les deux parties : exécutée, puis clôturée et archivée', async () => {
      const { bookingId, id } = await disputed();
      await staffAction(ctx, support, id, 'assign').expect(200);
      const short = await staffAction(ctx, support, id, 'recommend', {
        type: 'PARTIAL_RETENTION',
        ownerCompensation: 40_000,
        reason: 'Ok',
      }).expect(422);
      expect(short.body.code).toBe('DISPUTE_REASON_REQUIRED');
      await staffAction(ctx, support, id, 'recommend', {
        type: 'PARTIAL_RETENTION',
        ownerCompensation: 40_000,
        reason: REASON,
      }).expect(200);
      const { body: decided } = await staffAction(ctx, support, id, 'validate').expect(200);
      expect(decided).toMatchObject({
        status: 'DECISION_VALIDATED',
        decision: {
          type: 'PARTIAL_RETENTION',
          retainedDepositAmount: 40_000,
          outstandingAmount: 0,
        },
      });
      expect(subjectsOf(ctx, renter)).toContain(`Dossier ${decided.reference} : décision rendue`);
      const { body: renterView } = await detail(renter, id);
      expect(renterView.actions).toEqual(['MESSAGE', 'ACCEPT_DECISION', 'APPEAL']);
      await partyAction(ctx, renter, id, 'accept').expect(200);
      await partyAction(ctx, renter, id, 'accept').expect(409);
      const { body: paying } = await partyAction(ctx, owner, id, 'accept').expect(200);
      expect(paying.status).toBe('PAYMENT_IN_PROGRESS');
      const { body: booking } = await getBooking(ctx, renter, bookingId).expect(200);
      expect(booking).toMatchObject({
        status: 'COMPLETED',
        deposit: { status: 'SETTLEMENT_REQUESTED', retainedAmount: 40_000 },
      });
      const settlement = await settleDeposit(bookingId);
      expect(settlement).toMatchObject({ amount: 60_000, retainedAmount: 40_000 });
      await sweep();
      const { body: closed } = await staffDetail(id);
      expect(closed).toMatchObject({ status: 'CLOSED', archiveStatus: 'ARCHIVED' });
      expect(
        (closed.evidence as { status: string }[]).every((item) => item.status === 'ARCHIVED'),
      ).toBe(true);
      const late = await message(renter, id, { body: 'Merci.' }).expect(409);
      expect(late.body.code).toBe('DISPUTE_CLOSED_FOR_MESSAGES');
    });

    it('sans réponse, la décision s’exécute à la fin du délai de recours', async () => {
      const { bookingId } = await disputed();
      await decideDispute(ctx, admin, bookingId, {
        type: 'FULL_RETENTION',
        ownerCompensation: 100_000,
      });
      ctx.clock.advanceHours(71);
      expect((await sweep()).body.executed).toBe(0);
      ctx.clock.advanceHours(2);
      expect((await sweep()).body.executed).toBe(1);
      const { body: booking } = await getBooking(ctx, renter, bookingId).expect(200);
      expect(booking.deposit).toMatchObject({
        status: 'SETTLEMENT_REQUESTED',
        retainedAmount: 100_000,
      });
    });

    it('indemnisation au-delà de la caution : retenue plafonnée, reste dû signalé au support (D-055)', async () => {
      const { bookingId } = await disputed(180_000);
      const id = await decideDispute(ctx, admin, bookingId, {
        type: 'COMPENSATION',
        ownerCompensation: 180_000,
      });
      const { body } = await staffDetail(id);
      expect(body.decision).toMatchObject({
        retainedDepositAmount: 100_000,
        outstandingAmount: 80_000,
      });
      await partyAction(ctx, renter, id, 'accept').expect(200);
      await partyAction(ctx, owner, id, 'accept').expect(200);
      expect(subjectsOf(ctx, support)).toContain(`Reste dû sur le dossier ${body.reference}`);
    });

    it('remboursement au locataire : plafonné à la location encore remboursable', async () => {
      const { bookingId, id } = await disputed();
      await staffAction(ctx, admin, id, 'assign').expect(200);
      const tooMuch = await staffAction(ctx, admin, id, 'recommend', {
        type: 'REFUND',
        ownerCompensation: 0,
        renterRefund: 5_000_000,
        reason: REASON,
      }).expect(422);
      expect(tooMuch.body.code).toBe('DISPUTE_REFUND_TOO_HIGH');
      await staffAction(ctx, admin, id, 'recommend', {
        type: 'REFUND',
        ownerCompensation: 0,
        renterRefund: 10_000,
        reason: 'Climatisation en panne sur toute la location, constatée au retour.',
      }).expect(200);
      await staffAction(ctx, admin, id, 'validate').expect(200);
      await partyAction(ctx, renter, id, 'accept').expect(200);
      await partyAction(ctx, owner, id, 'accept').expect(200);
      const refunds = await refundsOfBooking(ctx, bookingId);
      expect(refunds).toContainEqual(expect.objectContaining({ kind: 'REFUND', amount: 10_000 }));
    });

    it('au-delà du seuil, la recommandation est validée par une autre personne', async () => {
      const { id } = await disputed(250_000);
      await staffAction(ctx, support, id, 'assign').expect(200);
      await staffAction(ctx, support, id, 'recommend', {
        type: 'COMPENSATION',
        ownerCompensation: 250_000,
        reason: REASON,
      }).expect(200);
      const same = await staffAction(ctx, support, id, 'validate').expect(409);
      expect(same.body.code).toBe('DISPUTE_FOUR_EYES');
      await staffAction(ctx, admin, id, 'validate').expect(200);
    });

    it('recours : examiné par une autre personne que l’auteur, décision définitive exécutée aussitôt', async () => {
      const { bookingId } = await disputed();
      const id = await decideDispute(ctx, admin, bookingId, {
        type: 'PARTIAL_RETENTION',
        ownerCompensation: 60_000,
      });
      const { body: appealed } = await partyAction(ctx, renter, id, 'appeal', {
        reason: 'La jante était déjà abîmée : voir la photo du départ.',
      }).expect(200);
      expect(appealed).toMatchObject({ status: 'APPEALED', appeal: { by: 'RENTER' } });
      await partyAction(ctx, owner, id, 'appeal', {
        reason: 'Je conteste aussi le montant retenu.',
      }).expect(409);
      const decide = (account: RegisteredAccount, body: object) =>
        staffAction(ctx, account, id, 'appeal-decision', { reason: REASON, ...body });
      expect((await decide(support, { outcome: 'CONFIRM' }).expect(403)).body.code).toBe(
        'DISPUTE_ADMIN_ONLY',
      );
      expect((await decide(admin, { outcome: 'CONFIRM' }).expect(409)).body.code).toBe(
        'DISPUTE_APPEAL_SAME_REVIEWER',
      );
      const reviewer = await staff(ctx, 'ADMIN');
      const { body } = await decide(reviewer, {
        outcome: 'AMEND',
        type: 'PARTIAL_RETENTION',
        ownerCompensation: 20_000,
      }).expect(200);
      expect(body).toMatchObject({
        status: 'PAYMENT_IN_PROGRESS',
        decision: { final: true, retainedDepositAmount: 20_000 },
      });
      expect(subjectsOf(ctx, renter)).toContain(`Dossier ${body.reference} : recours examiné`);
      const { body: booking } = await getBooking(ctx, owner, bookingId).expect(200);
      expect(booking.deposit.retainedAmount).toBe(20_000);
    });

    it('rejet de la contestation des frais du retour : les frais restent dus', async () => {
      const { id: bookingId } = (await confirmedBooking(
        ctx,
        { renter, owner, admin },
        { vehicleId, startAt: inHours(ctx, 2), endAt: inHours(ctx, 50) },
      )) as { id: string };
      await handover(ctx, 'check-in', parties(), bookingId, {
        mileageKm: 85_000,
        fuelLevelPercent: 75,
      });
      await handover(
        ctx,
        'check-out',
        parties(),
        bookingId,
        { mileageKm: 85_400, fuelLevelPercent: 75 },
        { damage: 'Pare-chocs arrière enfoncé' },
      );
      const id = await disputeIdOf(ctx, admin, bookingId);
      const { body } = await staffAction(ctx, support, id, 'reject', {
        reason: 'La photo du départ montre un pare-chocs intact.',
      }).expect(200);
      expect(body).toMatchObject({
        status: 'REJECTED',
        decision: { type: 'REJECTED', retainedDepositAmount: 30_000 },
      });
    });

    it('accord amiable non accepté par les deux parties : retour en médiation', async () => {
      const { bookingId } = await disputed();
      const id = await decideDispute(ctx, admin, bookingId, {
        type: 'AMICABLE',
        ownerCompensation: 25_000,
      });
      await partyAction(ctx, owner, id, 'accept').expect(200);
      ctx.clock.advanceHours(73);
      expect((await sweep()).body).toMatchObject({ lapsed: 1, executed: 0 });
      const { body } = await staffDetail(id);
      expect(body).toMatchObject({ status: 'MEDIATION', decision: null });
    });

    it('l’administration seule annule une décision avant son exécution', async () => {
      const { bookingId } = await disputed();
      const id = await decideDispute(ctx, admin, bookingId, {
        type: 'PARTIAL_RETENTION',
        ownerCompensation: 30_000,
      });
      const cancel = (account: RegisteredAccount) =>
        staffAction(ctx, account, id, 'cancel-decision', {
          reason: 'Nouvelle pièce déterminante reçue.',
        });
      await cancel(support).expect(403);
      const { body } = await cancel(admin).expect(200);
      expect(body).toMatchObject({ status: 'INVESTIGATING', decision: null });
    });
  });

  describe('transmission à l’assureur (MFC-11D §4)', () => {
    it('prépare le dossier, suit la réponse et l’inscrit dans la chronologie', async () => {
      const { id } = await disputed();
      const as = (account: RegisteredAccount) => bearer(account.accessToken);
      const path = `/admin/disputes/${id}`;
      const file = await ctx
        .http()
        .get(`${path}/insurer-file`)
        .set(as(support))
        .buffer(true)
        .parse((res, done) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => done(null, Buffer.concat(chunks)));
        })
        .expect(200);
      const archive = (file.body as Buffer).toString('latin1');
      expect(archive.startsWith('PK')).toBe(true);
      expect(archive).toContain('dossier.pdf');
      expect(archive).toContain('contrat.pdf');
      await ctx.http().get(`${path}/insurer-file`).set(as(owner)).expect(403);

      const send = () =>
        ctx.http().post(`${path}/insurer-claims`).set(as(support)).send({ insurer: 'Assureur A' });
      const { body: claim } = await send().expect(201);
      expect(claim).toMatchObject({ status: 'SENT', claimedAmount: 60_000 });
      expect((await send().expect(409)).body.code).toBe('INSURER_CLAIM_OPEN');
      const answer = (body: object) =>
        ctx.http().post(`${path}/insurer-claims/${claim.id}/answer`).set(as(support)).send(body);
      await answer({ status: 'SETTLED', settledAmount: 50_000 }).expect(409);
      await answer({ status: 'ACCEPTED', claimNumber: 'SIN-1' }).expect(200);
      await answer({ status: 'SETTLED' }).expect(422);
      const { body: settled } = await answer({ status: 'SETTLED', settledAmount: 50_000 });
      expect(settled).toMatchObject({ claimNumber: 'SIN-1', settledAmount: 50_000 });
      const { body: seen } = await ctx.http().get(`/disputes/${id}`).set(as(owner)).expect(200);
      expect(JSON.stringify(seen)).toContain('INSURER_NOTIFIED');
      expect(JSON.stringify(seen)).not.toContain('Assureur A');
    });
  });

  describe('historique, recherche et reporting (MFC-11E)', () => {
    it('recherche multicritère, statistiques et export tracé', async () => {
      const { bookingId, id } = await disputed();
      await staffAction(ctx, support, id, 'assign').expect(200);
      const search = (query: object) =>
        ctx.http().get('/admin/disputes').query(query).set(bearer(support.accessToken)).expect(200);
      expect((await search({ status: 'INVESTIGATING' })).body.total).toBe(1);
      expect((await search({ status: 'OPEN' })).body.total).toBe(0);
      const { body: booking } = await getBooking(ctx, owner, bookingId).expect(200);
      expect((await search({ q: booking.reference })).body.items).toMatchObject([{ id }]);
      const { body: stats } = await ctx
        .http()
        .get('/admin/disputes/stats')
        .set(bearer(support.accessToken))
        .expect(200);
      expect(stats).toMatchObject({
        created: 1,
        byCategory: { DAMAGE: 1 },
        autoQualificationRate: 1,
      });
      const csv = await ctx
        .http()
        .get('/admin/disputes/export')
        .set(bearer(support.accessToken))
        .expect(200);
      expect(csv.text.split('\n')[0]).toContain('dossier;reservation;categorie');
      const { body: journal } = await ctx
        .http()
        .get(`/admin/disputes/${id}/journal`)
        .set(bearer(admin.accessToken))
        .expect(200);
      expect((journal.items as { type: string }[]).map((event) => event.type)).toContain(
        'EXPORTED',
      );
    });
  });
});
