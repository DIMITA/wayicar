import { KkiapayPaymentProvider } from '../src/modules/payments/providers/kkiapay-payment-provider';
import { ManualTransfersService } from '../src/modules/payments/manual-transfers.service';
import { PaymentProvider } from '../src/modules/payments/providers/payment-provider';
import { bearer, RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  getBooking,
  handover,
  inHours,
  MOBILE_MONEY,
  readyRenter,
  requestBooking,
} from './support/bookings';
import { staff } from './support/kyc';
import {
  chargesOfBooking,
  count,
  ledgerTotal,
  refundParts,
  refundsOfBooking,
  setPayoutAccount,
  summaryOf,
  sweepPayments,
} from './support/payments';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

const SECRET = 'secret-partage-du-webhook-kkiapay-de-test-01';

interface Remote {
  status: string;
  amount: number;
  fees: number;
  partnerId: string;
}

/** KKiaPay joué en mémoire : mêmes routes et mêmes réponses que leur API, aucun appel réseau. */
describe('MFC-06 Paiement par KKiaPay', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let support: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let vehicleId: string;
  const remote = new Map<string, Remote>();
  let online = true;

  const http = (url: string, init: RequestInit) => {
    if (!online) return Promise.reject(new Error('réseau'));
    const { transactionId } = JSON.parse(init.body as string) as { transactionId: string };
    const found = remote.get(transactionId);
    if (found && url.endsWith('/revert')) found.status = 'REVERTED';
    const answer = found ?? { status: 'TRANSACTION_NOT_FOUND' };
    return Promise.resolve(new Response(JSON.stringify(answer), { status: found ? 200 : 400 }));
  };

  beforeAll(async () => {
    ctx = await createTestApp((builder) =>
      builder.overrideProvider(PaymentProvider).useFactory({
        factory: (desk: ManualTransfersService) =>
          new KkiapayPaymentProvider(
            {
              publicKey: 'cle-publique',
              privateKey: 'privee',
              secretKey: 'secrete',
              webhookSecret: SECRET,
              sandbox: true,
            },
            desk,
            http as typeof fetch,
          ),
        inject: [ManualTransfersService],
      }),
    );
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.scheduler.clear();
    ctx.paymentScheduler.clear();
    ctx.clock.reset();
    remote.clear();
    online = true;
    admin = await staff(ctx, 'ADMIN');
    support = await staff(ctx, 'SUPPORT');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin, { depositAmount: 50_000 });
  });
  afterAll(() => ctx.app.close());

  /** Demande acceptée, paiement demandé : 70 000 de location et 50 000 de caution. */
  const awaitingPayment = async (from = 2) => {
    const { body } = await requestBooking(ctx, renter, {
      vehicleId,
      startAt: inHours(ctx, from),
      endAt: inHours(ctx, from + 48),
    }).expect(201);
    const bookingId = body.id as string;
    await act(ctx, owner, bookingId, 'accept').expect(200);
    const { body: payment } = await act(ctx, renter, bookingId, 'payment', MOBILE_MONEY).expect(
      200,
    );
    const [charge] = await chargesOfBooking(ctx, bookingId);
    return { bookingId, paymentId: payment.id as string, chargeId: charge.id };
  };

  const paidInApp = (chargeId: string, id = 'tx-1', changes: Partial<Remote> = {}) => {
    remote.set(id, {
      status: 'SUCCESS',
      amount: 120_000,
      fees: 2_000,
      partnerId: chargeId,
      ...changes,
    });
    return id;
  };

  const confirm = (paymentId: string, transactionId: string, account = renter) =>
    ctx
      .http()
      .post(`/me/payments/checkout/${paymentId}/confirm`)
      .set(bearer(account.accessToken))
      .send({ transactionId });

  const webhook = (transactionId: string, partnerId: string, secret = SECRET) =>
    ctx
      .http()
      .post('/payments/webhooks/kkiapay')
      .set('x-kkiapay-secret', secret)
      .send({ transactionId, partnerId, event: 'transaction.success', isPaymentSucces: true });

  const statusOf = async (bookingId: string) =>
    (await getBooking(ctx, renter, bookingId).expect(200)).body.status as string;

  const transfer = (account: RegisteredAccount, id: string, verb: string, body = {}) =>
    ctx
      .http()
      .post(`/admin/payments/manual-transfers/${id}/${verb}`)
      .set(bearer(account.accessToken))
      .send(body);

  describe('encaissement ouvert dans l’application', () => {
    it('donne à l’application la clé publique seulement, puis confirme après vérification', async () => {
      const { bookingId, paymentId, chargeId } = await awaitingPayment();
      const { body } = await ctx
        .http()
        .get(`/me/payments/checkout/${paymentId}`)
        .set(bearer(renter.accessToken))
        .expect(200);
      expect(body).toMatchObject({
        chargeId,
        amount: 120_000,
        status: 'PENDING',
        operator: 'MTN',
        sdk: { publicKey: 'cle-publique', sandbox: true },
      });
      expect(JSON.stringify(body)).not.toMatch(/privee|secrete/);

      const result = await confirm(paymentId, paidInApp(chargeId)).expect(200);
      expect(result.body).toEqual({ status: 'SUCCEEDED', outcome: 'CONFIRMED' });
      expect(await statusOf(bookingId)).toBe('CONFIRMED');
      // Frais du prestataire déduits du propriétaire : 70 000 - 25 % - 2 000.
      const { body: summary } = await summaryOf(ctx, owner, bookingId).expect(200);
      expect(summary.owner).toMatchObject({ earned: 52_500, providerFee: 2_000, balance: 50_500 });
      expect(await ledgerTotal(ctx)).toBe(0);
    });

    it('retour de l’application perdu : le webhook confirme, une seule fois', async () => {
      const { bookingId, paymentId, chargeId } = await awaitingPayment();
      const id = paidInApp(chargeId);
      expect((await webhook(id, chargeId).expect(200)).body.status).toBe('PROCESSED');
      expect((await webhook(id, chargeId).expect(200)).body.status).toBe('DUPLICATE');
      await confirm(paymentId, id).expect(200);
      expect(await statusOf(bookingId)).toBe('CONFIRMED');
      expect(await count(ctx, 'receipts', `type = 'PAYMENT_RECEIPT'`)).toBe(1);
    });

    it('KKiaPay ne répond pas : rien n’est conclu, le webhook sera renvoyé', async () => {
      const { bookingId, chargeId } = await awaitingPayment();
      const id = paidInApp(chargeId);
      online = false;
      await webhook(id, chargeId).expect(503);
      expect(await statusOf(bookingId)).not.toBe('CONFIRMED');
      online = true;
      await webhook(id, chargeId).expect(200);
      expect(await statusOf(bookingId)).toBe('CONFIRMED');
    });

    it('refuse la transaction d’un autre paiement, un montant différent, un webhook non signé', async () => {
      const { bookingId, paymentId, chargeId } = await awaitingPayment();
      paidInApp('7a0c8a4e-8a53-4b0e-9d1b-2f6f1e1f0a01', 'tx-autre');
      const { body } = await confirm(paymentId, 'tx-autre').expect(422);
      expect(body.code).toBe('PAYMENT_REFERENCE_MISMATCH');
      await confirm(paymentId, paidInApp(chargeId), owner).expect(404);
      await webhook('tx-1', chargeId, 'mauvais-secret').expect(401);

      await confirm(paymentId, paidInApp(chargeId, 'tx-2', { amount: 100 })).expect(200);
      expect(await statusOf(bookingId)).not.toBe('CONFIRMED');
      expect(await count(ctx, 'security_events', `type = 'PAYMENT_ANOMALY'`)).toBeGreaterThan(0);
    });

    it('un essai refusé laisse recommencer dans la même session', async () => {
      const { bookingId, paymentId, chargeId } = await awaitingPayment();
      const failed = paidInApp(chargeId, 'tx-1', { status: 'FAILED' });
      const { body } = await confirm(paymentId, failed).expect(200);
      expect(body).toEqual({ status: 'PENDING', outcome: 'FAILED' });
      await confirm(paymentId, paidInApp(chargeId, 'tx-2')).expect(200);
      expect(await statusOf(bookingId)).toBe('CONFIRMED');
    });

    it('payé deux fois : la réservation reste payée une fois, l’équipe est alertée', async () => {
      const { paymentId, chargeId } = await awaitingPayment();
      await confirm(paymentId, paidInApp(chargeId)).expect(200);
      await webhook(paidInApp(chargeId, 'tx-2'), chargeId).expect(200);
      expect(await count(ctx, 'security_events', `type = 'PAYMENT_ANOMALY'`)).toBe(1);
      expect(await count(ctx, 'receipts', `type = 'PAYMENT_RECEIPT'`)).toBe(1);
    });

    it('jamais payé : la session se clôt à l’échéance', async () => {
      const { bookingId } = await awaitingPayment();
      ctx.clock.advanceHours(2);
      await sweepPayments(ctx);
      expect((await chargesOfBooking(ctx, bookingId))[0].status).toBe('TIMEOUT');
    });
  });

  describe('ce que l’API de KKiaPay ne sait pas faire passe par deux personnes', () => {
    const queue = async () =>
      (
        await ctx
          .http()
          .get('/admin/payments/manual-transfers')
          .set(bearer(support.accessToken))
          .expect(200)
      ).body.items as { id: string; operation: string; amount: number; phoneMasked: string }[];

    it('remboursement total : fait par KKiaPay, sans intervention', async () => {
      const { bookingId, paymentId, chargeId } = await awaitingPayment(240);
      await confirm(paymentId, paidInApp(chargeId)).expect(200);
      await act(ctx, renter, bookingId, 'cancel', { reason: 'CHANGE_OF_PLANS' }).expect(200);
      await sweepPayments(ctx);
      expect(remote.get('tx-1')!.status).toBe('REVERTED');
      expect((await refundsOfBooking(ctx, bookingId))[0].status).toBe('REFUNDED');
      expect(await queue()).toHaveLength(0);
      const { body: summary } = await summaryOf(ctx, admin, bookingId).expect(200);
      expect(summary.owner.balance).toBe(0);
      expect(summary.platform.providerFee).toBe(2_000);
    });

    it('remboursement partiel : payé par l’un, confirmé par l’autre', async () => {
      const { bookingId, paymentId, chargeId } = await awaitingPayment(72);
      await confirm(paymentId, paidInApp(chargeId)).expect(200);
      await act(ctx, renter, bookingId, 'cancel', { reason: 'CHANGE_OF_PLANS' }).expect(200);
      await sweepPayments(ctx);
      const [item] = await queue();
      expect(item).toMatchObject({ operation: 'REFUND', amount: 85_000, chargeReference: 'tx-1' });

      await transfer(support, item.id, 'confirm').expect(409);
      await transfer(support, item.id, 'declare', { reference: 'KKP-001' }).expect(200);
      expect((await transfer(support, item.id, 'confirm').expect(403)).body.code).toBe(
        'SECOND_PERSON_REQUIRED',
      );
      const [refund] = await refundsOfBooking(ctx, bookingId);
      expect(refund.status).toBe('IN_PROGRESS');
      await transfer(admin, item.id, 'confirm').expect(200);
      expect((await refundsOfBooking(ctx, bookingId))[0].status).toBe('REFUNDED');
      expect((await refundParts(ctx, refund.id))[0].status).toBe('SUCCEEDED');
      expect(await ledgerTotal(ctx)).toBe(0);
    });

    it('versement au propriétaire : numéro complet au staff seulement, puis versé', async () => {
      await setPayoutAccount(ctx, owner);
      const { bookingId, paymentId, chargeId } = await awaitingPayment();
      await confirm(paymentId, paidInApp(chargeId)).expect(200);
      const readings = { mileageKm: 85_000, fuelLevelPercent: 75 };
      await handover(ctx, 'check-in', { renter, owner }, bookingId, readings);
      await handover(ctx, 'check-out', { renter, owner }, bookingId, readings, {});
      await sweepPayments(ctx);
      const item = (await queue()).find(({ operation }) => operation === 'PAYOUT')!;
      expect(item).toMatchObject({ amount: 50_500, phoneMasked: '+229 01 ** ** 00 02' });
      const url = `/admin/payments/manual-transfers/${item.id}`;
      const { body: detail } = await ctx
        .http()
        .get(url)
        .set(bearer(support.accessToken))
        .expect(200);
      expect(detail.phone).toBe('+2290197000002');
      await ctx.http().get(url).set(bearer(owner.accessToken)).expect(403);

      await transfer(admin, item.id, 'declare', { reference: 'KKP-002' }).expect(200);
      await transfer(support, item.id, 'fail', { reason: 'Trop tard' }).expect(409);
      await transfer(support, item.id, 'confirm').expect(200);
      expect(await count(ctx, 'payouts', `status = 'PAID'`)).toBe(1);
    });
  });
});
