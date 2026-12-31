import { AdministrableSettingsService } from '../src/settings/administrable-settings.service';
import { bearer, RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  getBooking,
  handover,
  inHours,
  readyRenter,
  simulate,
  subjectsOf,
} from './support/bookings';
import { resolveDispute } from './support/disputes';
import { staff } from './support/kyc';
import {
  count,
  ledgerTotal,
  PAYOUT_ACCOUNT,
  putPayoutAccount,
  requestPayoutCode,
  refundsOfBooking,
  securityEventTypes,
  setPayoutAccount,
  simulatePayout,
  summaryOf,
  sweepPayments,
} from './support/payments';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

describe('MFC-06E Versements aux propriétaires', () => {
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
    await ctx.app.get(AdministrableSettingsService).reload();
    ctx.messages.clear();
    ctx.scheduler.clear();
    ctx.paymentScheduler.clear();
    ctx.clock.reset();
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin, { depositAmount: 50_000 });
  });
  afterAll(() => ctx.app.close());

  const readings = { mileageKm: 85_000, fuelLevelPercent: 75 };

  /** Location de 2 jours terminée : 70 000 FCFA, 52 500 nets pour le propriétaire. */
  const completed = async (damage = false): Promise<string> => {
    const { id } = (await confirmedBooking(
      ctx,
      { renter, owner, admin },
      { vehicleId, startAt: inHours(ctx, 2), endAt: inHours(ctx, 50) },
    )) as { id: string };
    await handover(ctx, 'check-in', { renter, owner }, id, readings);
    await handover(ctx, 'check-out', { renter, owner }, id, readings, {
      damage: damage ? 'Dommage constaté au retour' : undefined,
    });
    return id;
  };

  const setting = (key: string, value: unknown) =>
    ctx
      .http()
      .patch(`/admin/settings/${key}`)
      .set(bearer(admin.accessToken))
      .send({ value })
      .expect(200);

  const overview = async () =>
    (await ctx.http().get('/me/payouts/overview').set(bearer(owner.accessToken)).expect(200))
      .body as {
      availableAmount: number;
      pendingAmount: number;
      blockers: string[];
      earnings: { bookingId: string; balance: number; wait: string | null }[];
      openPayout: { id: string; status: string; amount: number } | null;
    };

  describe('contrôle du risque avant de verser (D-099)', () => {
    const payouts = async () =>
      ctx.dataSource.query<{ status: string; blockers: string[]; amount: number }[]>(
        'SELECT status, blockers, amount FROM payouts',
      );
    const compliance = (path: string, body: object) =>
      ctx
        .http()
        .post(`/admin/compliance/alerts/${path}`)
        .set(bearer(admin.accessToken))
        .send(body)
        .expect(200);

    it('refuse de verser à un propriétaire à risque, une seule alerte, puis verse une fois le doute levé', async () => {
      await setPayoutAccount(ctx, owner);
      await completed();
      await setting('risk.unusualAmount', 10_000);
      await setting('risk.blockScore', 45);
      ctx.clock.advance(25 * 3_600_000);
      await sweepPayments(ctx);
      await sweepPayments(ctx);
      expect(await payouts()).toEqual([
        { status: 'HELD', blockers: ['RISK_REFUSED'], amount: 52_500 },
      ]);
      const alerts = await ctx.dataSource.query<{ id: string; blockedAmount: number }[]>(
        `SELECT id, "blockedAmount" FROM compliance_alerts WHERE operation = 'OWNER_PAYOUT'`,
      );
      expect(alerts).toEqual([{ id: expect.any(String), blockedAmount: 52_500 }]);
      expect(subjectsOf(ctx, owner).filter((s) => s === 'Versement en attente')).toHaveLength(1);

      const note = 'Contrôle du dossier';
      await compliance(`${alerts[0].id}/status`, { note, status: 'IN_REVIEW' });
      await sweepPayments(ctx);
      expect((await payouts())[0].status).toBe('HELD');
      await compliance(`${alerts[0].id}/status`, { note, status: 'CLOSED', decision: 'CLEARED' });
      await sweepPayments(ctx);
      expect(await payouts()).toEqual([{ status: 'IN_PROGRESS', blockers: [], amount: 52_500 }]);
    });

    it('un versement demandé par l’équipe est refusé aussi', async () => {
      await setPayoutAccount(ctx, owner);
      await completed();
      await setting('risk.unusualAmount', 10_000);
      await setting('risk.blockScore', 45);
      ctx.clock.advance(25 * 3_600_000);
      await ctx
        .http()
        .post('/admin/payments/payouts/run')
        .set(bearer(admin.accessToken))
        .send({ ownerId: owner.id });
      expect((await payouts())[0]).toMatchObject({ status: 'HELD', blockers: ['RISK_REFUSED'] });
    });
  });

  describe('coordonnées de versement Mobile Money (WF-05, MFC-06E §9)', () => {
    it('enregistrées chiffrées, affichées masquées, changement journalisé et notifié', async () => {
      const { body } = await setPayoutAccount(ctx, owner);
      expect(body).toMatchObject({
        method: 'MOBILE_MONEY',
        operator: 'MTN',
        phoneMasked: '+229 01 ** ** 00 02',
        holderName: 'Koffi Mensah',
      });
      expect(JSON.stringify(body)).not.toContain('0197000002');
      const [stored] = await ctx.dataSource.query<{ phoneEncrypted: string }[]>(
        `SELECT "phoneEncrypted" FROM payout_accounts`,
      );
      expect(Buffer.from(stored.phoneEncrypted, 'base64').toString('latin1')).not.toContain(
        '0197000002',
      );
      await ctx.http().get('/me/payout-account').set(bearer(owner.accessToken)).expect(200);
      expect(await securityEventTypes(ctx)).toContain('PAYOUT_ACCOUNT_CHANGED');
      expect(subjectsOf(ctx, owner)).toContain('Coordonnées de versement modifiées');
    });

    it('verse par virement bancaire sur un IBAN vérifié', async () => {
      const iban = 'FR76 3000 6000 0112 3456 7890 189';
      const bank = { operator: 'BANK', phone: iban, holderName: 'Koffi Mensah' };
      const { body } = await setPayoutAccount(ctx, owner, bank);
      expect(body).toMatchObject({ method: 'BANK_TRANSFER', phoneMasked: 'FR76 ** ** 0189' });
      const wrong = await setPayoutAccount(ctx, owner, { ...bank, phone: 'FR7612' }, 422);
      expect(wrong.body.code).toBe('BANK_ACCOUNT_INVALID');
      await setting('features.bankPayouts', false);
      await setPayoutAccount(ctx, owner, bank, 422);
      await setting('features.bankPayouts', true);
    });

    it('refuse un numéro invalide, un opérateur inconnu, un compte non propriétaire', async () => {
      const invalid = await setPayoutAccount(
        ctx,
        owner,
        { operator: 'MTN', phone: '12345', holderName: 'Koffi' },
        422,
      );
      expect(invalid.body.code).toBe('PAYER_PHONE_INVALID');
      await setPayoutAccount(
        ctx,
        owner,
        { operator: 'ORANGE', phone: '+2290197000002', holderName: 'Koffi' },
        422,
      );
      await setPayoutAccount(ctx, renter, PAYOUT_ACCOUNT, 403);
      const { body } = await ctx
        .http()
        .get('/me/payout-account')
        .set(bearer(owner.accessToken))
        .expect(404);
      expect(body.code).toBe('PAYOUT_ACCOUNT_NOT_FOUND');
    });
  });

  describe('ré-authentification par code SMS avant de changer les coordonnées (session volée)', () => {
    const failures = async () =>
      ctx.dataSource.query<{ result: string; metadata: { reason: string } }[]>(
        `SELECT result, metadata FROM security_events WHERE type = 'PAYOUT_ACCOUNT_CHANGE_FAILED'
          ORDER BY "occurredAt"`,
      );

    it('envoie le code au numéro vérifié du compte, jamais au numéro de versement saisi', async () => {
      ctx.messages.clear();
      const { body } = await requestPayoutCode(ctx, owner, undefined, 200);
      expect(body).toEqual({ expiresInSeconds: 600, phoneMasked: expect.stringContaining('**') });
      expect(ctx.messages.messagesTo(owner.phone)).toHaveLength(1);
      expect(ctx.messages.messagesTo(PAYOUT_ACCOUNT.phone)).toHaveLength(0);
    });

    it('refuse l’enregistrement sans code, et le journalise', async () => {
      const { body } = await putPayoutAccount(ctx, owner, PAYOUT_ACCOUNT).expect(422);
      expect(body.code).toBe('PAYOUT_ACCOUNT_CODE_REQUIRED');
      await ctx.http().get('/me/payout-account').set(bearer(owner.accessToken)).expect(404);
      expect(await failures()).toEqual([
        {
          result: 'FAILURE',
          metadata: expect.objectContaining({ reason: 'PAYOUT_ACCOUNT_CODE_REQUIRED' }),
        },
      ]);
    });

    it('un code obtenu pour un numéro ne valide pas un autre numéro', async () => {
      await requestPayoutCode(ctx, owner, undefined, 200);
      const code = ctx.messages.lastCodeFor(owner.phone);
      const { body } = await putPayoutAccount(ctx, owner, {
        ...PAYOUT_ACCOUNT,
        phone: '+2290197000099',
        code,
      }).expect(400);
      expect(body.code).toBe('OTP_INVALID');
      await ctx.http().get('/me/payout-account').set(bearer(owner.accessToken)).expect(404);
      expect(await failures()).toEqual([
        { result: 'FAILURE', metadata: expect.objectContaining({ reason: 'OTP_INVALID' }) },
      ]);

      await putPayoutAccount(ctx, owner, { ...PAYOUT_ACCOUNT, code }).expect(200);
    });

    it('refuse un code faux, puis un code déjà utilisé', async () => {
      await requestPayoutCode(ctx, owner, undefined, 200);
      const code = ctx.messages.lastCodeFor(owner.phone);
      const wrong = code === '000000' ? '111111' : '000000';
      await putPayoutAccount(ctx, owner, { ...PAYOUT_ACCOUNT, code: wrong }).expect(400);
      await putPayoutAccount(ctx, owner, { ...PAYOUT_ACCOUNT, code }).expect(200);
      const { body } = await putPayoutAccount(ctx, owner, { ...PAYOUT_ACCOUNT, code }).expect(400);
      expect(body.code).toBe('OTP_INVALID');
      expect(await failures()).toHaveLength(2);
    });

    it('n’envoie pas de code pour des coordonnées invalides', async () => {
      ctx.messages.clear();
      const { body } = await requestPayoutCode(
        ctx,
        owner,
        { operator: 'ORANGE', phone: PAYOUT_ACCOUNT.phone },
        422,
      );
      expect(body.code).toBe('PAYMENT_OPERATOR_UNSUPPORTED');
      expect(ctx.messages.messagesTo(owner.phone)).toHaveLength(0);
    });
  });

  describe('critère : le montant net est correctement calculé et versé', () => {
    it('sans délai réglé : versé dès le retour du véhicule', async () => {
      await setPayoutAccount(ctx, owner);
      await completed();
      expect((await sweepPayments(ctx)).payoutsSubmitted).toBe(1);
    });

    it('le montant minimum et la fréquence se règlent dans l’administration', async () => {
      await setPayoutAccount(ctx, owner);
      await setting('payments.minPayoutAmount', 60_000);
      await completed();
      await sweepPayments(ctx);
      expect((await overview()).openPayout).toBeNull();

      await setting('payments.minPayoutAmount', 1);
      await setting('payments.payoutIntervalHours', 168);
      await sweepPayments(ctx);
      await simulatePayout(ctx, admin, (await overview()).openPayout!.id, 'success').expect(200);
      ctx.clock.advanceHours(24);
      await completed();
      await sweepPayments(ctx);
      expect((await overview()).openPayout).toBeNull();
      ctx.clock.advanceHours(168);
      await sweepPayments(ctx);
      expect((await overview()).openPayout).toMatchObject({ status: 'IN_PROGRESS' });
    });

    it('versé après le délai suivant le check-out, justificatif et notification', async () => {
      await setting('payments.payoutDelayHours', 24);
      await setPayoutAccount(ctx, owner);
      const id = await completed();
      ctx.clock.advanceHours(23);
      await sweepPayments(ctx);
      const waiting = await overview();
      expect(waiting).toMatchObject({
        availableAmount: 0,
        pendingAmount: 52_500,
        openPayout: null,
      });
      expect(waiting.earnings).toEqual([
        expect.objectContaining({ bookingId: id, balance: 52_500, wait: 'PAYOUT_DELAY' }),
      ]);

      ctx.clock.advanceHours(1);
      const report = await sweepPayments(ctx);
      expect(report.payoutsSubmitted).toBe(1);
      const { openPayout } = await overview();
      expect(openPayout).toMatchObject({ status: 'IN_PROGRESS', amount: 52_500 });
      const { body: listed } = await ctx
        .http()
        .get('/me/payouts')
        .set(bearer(owner.accessToken))
        .expect(200);
      const { body: booking } = await getBooking(ctx, owner, id).expect(200);
      expect(listed.items[0]).toMatchObject({
        items: [{ bookingId: id, bookingReference: booking.reference, amount: 52_500 }],
        phoneMasked: '+229 01 ** ** 00 02',
      });
      const { body: detail } = await ctx
        .http()
        .get(`/me/payouts/${openPayout!.id}`)
        .set(bearer(owner.accessToken))
        .expect(200);
      expect(detail).toEqual(listed.items[0]);
      const other = await verifiedOwner(ctx, admin);
      const { body: hidden } = await ctx
        .http()
        .get(`/me/payouts/${openPayout!.id}`)
        .set(bearer(other.accessToken))
        .expect(404);
      expect(hidden.code).toBe('PAYOUT_NOT_FOUND');

      await simulatePayout(ctx, admin, openPayout!.id, 'success').expect(200);
      const after = await overview();
      expect(after).toMatchObject({ availableAmount: 0, pendingAmount: 0, openPayout: null });
      const { body: summary } = await summaryOf(ctx, owner, id).expect(200);
      expect(summary.owner).toMatchObject({ earned: 52_500, paidOut: 52_500, balance: 0 });
      expect(subjectsOf(ctx, owner)).toContain('Versement effectué');
      expect(await count(ctx, 'receipts', `type = 'PAYOUT_STATEMENT'`)).toBe(1);
      const { body: receipts } = await ctx
        .http()
        .get('/me/receipts')
        .set(bearer(owner.accessToken))
        .expect(200);
      expect(receipts.items[0]).toMatchObject({
        type: 'PAYOUT_STATEMENT',
        bookingId: null,
        details: {
          bookingReference: null,
          items: [{ bookingId: id, bookingReference: booking.reference, amount: 52_500 }],
        },
      });
      expect(await ledgerTotal(ctx)).toBe(0);
    });

    it('sans coordonnées : versement retenu, propriétaire prévenu, puis versé une fois renseignées', async () => {
      await completed();
      ctx.clock.advanceHours(24);
      await sweepPayments(ctx);
      const held = await overview();
      expect(held.blockers).toEqual(['PAYOUT_ACCOUNT_MISSING']);
      expect(held.openPayout).toMatchObject({ status: 'HELD', amount: 52_500 });
      expect(subjectsOf(ctx, owner)).toContain('Versement en attente');
      await sweepPayments(ctx);
      expect(subjectsOf(ctx, owner).filter((s) => s === 'Versement en attente')).toHaveLength(1);

      await setPayoutAccount(ctx, owner);
      await sweepPayments(ctx);
      const released = await overview();
      expect(released.openPayout).toMatchObject({
        id: held.openPayout!.id,
        status: 'IN_PROGRESS',
      });
    });

    it('dette MFC-05 : le versement tient compte d’un remboursement partiel', async () => {
      await setPayoutAccount(ctx, owner);
      const { id } = (await confirmedBooking(
        ctx,
        { renter, owner, admin },
        { vehicleId, startAt: inHours(ctx, 72), endAt: inHours(ctx, 120) },
      )) as { id: string };
      await act(ctx, renter, id, 'cancel', { reason: 'CHANGE_OF_PLANS' }).expect(200);
      await sweepPayments(ctx);
      expect((await overview()).earnings[0]).toMatchObject({ wait: 'REFUND_IN_PROGRESS' });
      const [refund] = await refundsOfBooking(ctx, id);
      await simulate(ctx, admin, refund.bookingPaymentId, 'settlement').expect(200);
      await sweepPayments(ctx);
      const { openPayout } = await overview();
      expect(openPayout).toMatchObject({ status: 'IN_PROGRESS', amount: 26_250 });
      const { body: booking } = await getBooking(ctx, owner, id).expect(200);
      expect(booking.price.ownerPayoutAmount).toBe(52_500);
    });
  });

  describe('critère : aucun versement tant que la réservation est bloquée (MFC-06E §6)', () => {
    it('litige : gelé, puis versé avec la retenue de caution après décision', async () => {
      await setPayoutAccount(ctx, owner);
      const id = await completed(true);
      ctx.clock.advanceHours(24);
      await sweepPayments(ctx);
      expect((await overview()).earnings[0].wait).toBe('DISPUTE_OPEN');
      await resolveDispute(ctx, { admin, renter, owner }, id, 20_000, 50_000);
      const [settlement] = await refundsOfBooking(ctx, id);
      await simulate(ctx, admin, settlement.bookingPaymentId, 'settlement').expect(200);
      await sweepPayments(ctx);
      expect((await overview()).openPayout).toMatchObject({ amount: 72_500 });
    });

    it('retenue imposée par l’administration, levée ensuite', async () => {
      await setPayoutAccount(ctx, owner);
      const id = await completed();
      ctx.clock.advanceHours(24);
      const support = await staff(ctx, 'SUPPORT');
      const holdUrl = `/admin/payments/bookings/${id}/payout-hold`;
      await ctx
        .http()
        .post(holdUrl)
        .set(bearer(support.accessToken))
        .send({ reason: 'Vérification de fraude' })
        .expect(403);
      await ctx
        .http()
        .post(holdUrl)
        .set(bearer(admin.accessToken))
        .send({ reason: 'Vérification de fraude' })
        .expect(201);
      expect(subjectsOf(ctx, owner)).toContain('Retenue appliquée');
      await sweepPayments(ctx);
      expect((await overview()).earnings[0].wait).toBe('HELD_BY_ADMIN');
      await ctx.http().delete(holdUrl).set(bearer(admin.accessToken)).expect(204);
      await sweepPayments(ctx);
      expect((await overview()).openPayout).toMatchObject({ status: 'IN_PROGRESS' });
    });
  });

  describe('échec du versement (MFC-06E §8)', () => {
    it('nouveaux essais automatiques espacés, puis arrêt ; un message au début et à la fin', async () => {
      await setPayoutAccount(ctx, owner);
      await completed();
      const failOnce = async () => {
        await sweepPayments(ctx);
        await simulatePayout(ctx, admin, (await overview()).openPayout!.id, 'failure').expect(200);
      };
      const failures = () => subjectsOf(ctx, owner).filter((s) => s === 'Versement échoué').length;
      await failOnce();
      for (const hours of [0.5, 2, 12]) {
        await sweepPayments(ctx);
        expect((await overview()).openPayout).toBeNull();
        ctx.clock.advanceHours(hours);
        expect(failures()).toBe(1);
        await failOnce();
      }
      expect(failures()).toBe(2);
      ctx.clock.advanceHours(240);
      await sweepPayments(ctx);
      expect((await overview()).openPayout).toBeNull();
      expect(await ledgerTotal(ctx)).toBe(0);
    });

    it('le dû revient au propriétaire, relancé après mise à jour des coordonnées ou par le support', async () => {
      await setPayoutAccount(ctx, owner);
      await completed();
      ctx.clock.advanceHours(24);
      await sweepPayments(ctx);
      const first = (await overview()).openPayout!;
      await simulatePayout(ctx, admin, first.id, 'failure').expect(200);
      expect(subjectsOf(ctx, owner)).toContain('Versement échoué');
      const failed = await overview();
      expect(failed).toMatchObject({ availableAmount: 52_500, openPayout: null });
      expect(await ledgerTotal(ctx)).toBe(0);

      await sweepPayments(ctx);
      expect((await overview()).openPayout).toBeNull();

      const support = await staff(ctx, 'SUPPORT');
      const { body } = await ctx
        .http()
        .post('/admin/payments/payouts/run')
        .set(bearer(support.accessToken))
        .send({ ownerId: owner.id })
        .expect(200);
      expect(body.payout).toMatchObject({ status: 'IN_PROGRESS', amount: 52_500 });
      expect(body.payout.id).not.toBe(first.id);
    });
  });
});
