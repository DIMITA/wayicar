import { PaymentJob } from '../src/modules/payments/ports/payment-scheduler';
import { bearer, RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  eventTypes,
  getBooking,
  inHours,
  MOBILE_MONEY,
  readyRenter,
  requestBooking,
  simulate,
  subjectsOf,
} from './support/bookings';
import { staff } from './support/kyc';
import {
  chargeOf,
  chargesOfBooking,
  count,
  fakeProvider,
  ledgerTotal,
  postWebhook,
  ProviderOperation,
  ProviderStatus,
  refundsOfBooking,
  runPaymentJob,
  securityEventTypes,
  summaryOf,
  webhook,
} from './support/payments';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

describe('MFC-06A Paiement d’une réservation', () => {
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
    ctx.paymentScheduler.clear();
    ctx.clock.reset();
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin, { depositAmount: 50_000 });
  });
  afterAll(() => ctx.app.close());

  /** Demande acceptée : le locataire doit payer (D-002). */
  const awaitingPayment = async () => {
    const { body } = await requestBooking(ctx, renter, {
      vehicleId,
      startAt: inHours(ctx, 72),
      endAt: inHours(ctx, 120),
    }).expect(201);
    await act(ctx, owner, body.id as string, 'accept').expect(200);
    return body.id as string;
  };

  const pay = async (bookingId: string, body: Record<string, unknown> = MOBILE_MONEY) => {
    const { body: payment } = await act(ctx, renter, bookingId, 'payment', body).expect(200);
    return { paymentId: payment.id as string, charge: await chargeOf(ctx, payment.id as string) };
  };

  const confirmations = async (bookingId: string) =>
    (await eventTypes(ctx, renter, bookingId)).filter((type) => type === 'CONFIRM_PAYMENT').length;

  describe('ouverture de la session Mobile Money (WF-13)', () => {
    it('ouvre une session en attente, plafonnée à l’échéance de la réservation', async () => {
      const bookingId = await awaitingPayment();
      const { body: booking } = await getBooking(ctx, renter, bookingId).expect(200);
      const { charge } = await pay(bookingId);
      expect(charge).toMatchObject({ status: 'PENDING', operator: 'MTN', amount: 120_000 });
      expect(new Date(charge.expiresAt).toISOString()).toBe(booking.deadlines.payment);
      expect(charge.payerPhoneMasked).toContain('**');
      expect(charge.payerPhoneMasked).not.toBe(renter.phone);
      expect(ctx.paymentScheduler.find(PaymentJob.VerifyCharge, charge.id)?.runAt).toEqual(
        new Date(charge.expiresAt),
      );
      expect(subjectsOf(ctx, renter)).toContain('Paiement en attente');
    });

    it('accepte un autre numéro, au format international', async () => {
      const bookingId = await awaitingPayment();
      const { charge } = await pay(bookingId, { operator: 'moov', phone: '+229 01 97 00 00 02' });
      expect(charge).toMatchObject({ operator: 'MOOV', payerPhoneMasked: '+229 01 ** ** 00 02' });
    });

    it('accepte la carte bancaire quand elle est ouverte, sans demander de numéro', async () => {
      const bookingId = await awaitingPayment();
      const card = () => act(ctx, renter, bookingId, 'payment', { operator: 'CARD' });
      expect((await card().expect(422)).body.code).toBe('PAYMENT_OPERATOR_UNSUPPORTED');
      await ctx
        .http()
        .patch('/admin/settings/features.cardPayments')
        .set(bearer(admin.accessToken))
        .send({ value: true })
        .expect(200);
      const { charge } = await pay(bookingId, { operator: 'CARD' });
      expect(charge).toMatchObject({ operator: 'CARD', status: 'PENDING', payerPhoneMasked: '' });
    });

    it('refuse un opérateur non proposé ou un numéro invalide, sans créer de demande', async () => {
      const bookingId = await awaitingPayment();
      const operator = await act(ctx, renter, bookingId, 'payment', { operator: 'WAVE' }).expect(
        422,
      );
      expect(operator.body.code).toBe('PAYMENT_OPERATOR_UNSUPPORTED');
      const phone = await act(ctx, renter, bookingId, 'payment', {
        operator: 'MTN',
        phone: '0197000002',
      }).expect(422);
      expect(phone.body.code).toBe('PAYER_PHONE_INVALID');
      await act(ctx, renter, bookingId, 'payment', {}).expect(400);
      expect(await chargesOfBooking(ctx, bookingId)).toEqual([]);
      const { body } = await getBooking(ctx, renter, bookingId).expect(200);
      expect(body.payments.items).toEqual([]);
    });

    it('double envoi simultané : une seule session chez le prestataire', async () => {
      const bookingId = await awaitingPayment();
      const [first, second] = await Promise.all([
        act(ctx, renter, bookingId, 'payment', MOBILE_MONEY),
        act(ctx, renter, bookingId, 'payment', MOBILE_MONEY),
      ]);
      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(second.body.id).toBe(first.body.id);
      expect(await chargesOfBooking(ctx, bookingId)).toHaveLength(1);
    });
  });

  describe('critère : le paiement confirmé active la réservation (RG-PAY-01)', () => {
    it('webhook vérifié : réservation confirmée, journal équilibré, reçu émis', async () => {
      const bookingId = await awaitingPayment();
      const { charge } = await pay(bookingId);
      fakeProvider(ctx).settle(charge.providerReference, ProviderStatus.Succeeded);
      const { body } = await webhook(
        ctx,
        ProviderOperation.Charge,
        charge.providerReference,
      ).expect(200);
      expect(body).toEqual({ received: true, status: 'PROCESSED' });
      const { body: booking } = await getBooking(ctx, renter, bookingId).expect(200);
      expect(booking.status).toBe('CONFIRMED');
      expect((await chargeOf(ctx, charge.bookingPaymentId)).status).toBe('SUCCEEDED');
      expect(await ledgerTotal(ctx)).toBe(0);
      const { body: summary } = await summaryOf(ctx, owner, bookingId).expect(200);
      expect(summary).toMatchObject({
        collected: { rental: 70_000, serviceFee: 0, deposit: 50_000, total: 120_000 },
        deposit: { held: 50_000 },
        platform: { commission: 17_500 },
        owner: { earned: 52_500, balance: 52_500, paidOut: 0 },
      });
      expect(summary.charges).toBeUndefined();
      const { body: receipts } = await ctx
        .http()
        .get('/me/receipts')
        .set(bearer(renter.accessToken))
        .expect(200);
      expect(receipts.items).toEqual([
        expect.objectContaining({ type: 'PAYMENT_RECEIPT', amount: 120_000, bookingId }),
      ]);
    });

    it('webhook rejoué deux fois : un seul effet', async () => {
      const bookingId = await awaitingPayment();
      const { charge } = await pay(bookingId);
      fakeProvider(ctx).settle(charge.providerReference, ProviderStatus.Succeeded);
      await webhook(ctx, ProviderOperation.Charge, charge.providerReference, 'evt-42').expect(200);
      const { body } = await webhook(
        ctx,
        ProviderOperation.Charge,
        charge.providerReference,
        'evt-42',
      ).expect(200);
      expect(body.status).toBe('DUPLICATE');
      expect(await confirmations(bookingId)).toBe(1);
      expect(await count(ctx, 'receipts', `type = 'PAYMENT_RECEIPT'`)).toBe(1);
      expect(await count(ctx, 'ledger_postings')).toBe(1);
      expect(await count(ctx, 'payment_webhook_events')).toBe(1);
    });

    it('signature invalide : 401, aucun effet, tentative journalisée', async () => {
      const bookingId = await awaitingPayment();
      const { charge } = await pay(bookingId);
      fakeProvider(ctx).settle(charge.providerReference, ProviderStatus.Succeeded);
      const { rawBody, headers } = fakeProvider(ctx).signedWebhook(
        'evt-1',
        ProviderOperation.Charge,
        charge.providerReference,
      );
      const forged = Buffer.from(rawBody.toString().replace('evt-1', 'evt-2'));
      const { body } = await postWebhook(ctx, forged, headers).expect(401);
      expect(body.code).toBe('WEBHOOK_SIGNATURE_INVALID');
      await postWebhook(ctx, rawBody, { 'x-fake-signature': 'deadbeef' }).expect(401);
      const { body: booking } = await getBooking(ctx, renter, bookingId).expect(200);
      expect(booking.status).toBe('PENDING_PAYMENT');
      expect(await count(ctx, 'payment_webhook_events')).toBe(0);
      expect(await securityEventTypes(ctx)).toContain('PAYMENT_WEBHOOK_REJECTED');
    });

    it('le prestataire dément le webhook : rien ne change', async () => {
      const bookingId = await awaitingPayment();
      const { charge } = await pay(bookingId);
      const provider = fakeProvider(ctx);
      const rawBody = Buffer.from(
        JSON.stringify({
          id: 'evt-menteur',
          operation: 'CHARGE',
          reference: charge.providerReference,
          status: 'SUCCEEDED',
        }),
      );
      await postWebhook(ctx, rawBody, { 'x-fake-signature': provider.sign(rawBody) }).expect(200);
      expect((await chargeOf(ctx, charge.bookingPaymentId)).status).toBe('PENDING');
      const { body: booking } = await getBooking(ctx, renter, bookingId).expect(200);
      expect(booking.status).toBe('PENDING_PAYMENT');
      expect(await count(ctx, 'ledger_postings')).toBe(0);
    });

    it('montant incohérent chez le prestataire : non confirmé, anomalie signalée', async () => {
      const bookingId = await awaitingPayment();
      const { paymentId } = await pay(bookingId);
      await ctx
        .http()
        .post(`/admin/bookings/payments/${paymentId}/simulate-success`)
        .set(bearer(admin.accessToken))
        .send({ amount: 100 })
        .expect(200);
      expect((await chargeOf(ctx, paymentId)).status).toBe('PENDING');
      const { body: booking } = await getBooking(ctx, renter, bookingId).expect(200);
      expect(booking.status).toBe('PENDING_PAYMENT');
      expect(await securityEventTypes(ctx)).toContain('PAYMENT_ANOMALY');
    });

    it('notifications simultanées pour un même paiement : une seule confirmation', async () => {
      const bookingId = await awaitingPayment();
      const { charge } = await pay(bookingId);
      fakeProvider(ctx).settle(charge.providerReference, ProviderStatus.Succeeded);
      const responses = await Promise.all(
        [1, 2, 3].map(() => webhook(ctx, ProviderOperation.Charge, charge.providerReference)),
      );
      expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
      expect(await confirmations(bookingId)).toBe(1);
      expect(await count(ctx, 'receipts', `type = 'PAYMENT_RECEIPT'`)).toBe(1);
      expect(await count(ctx, 'ledger_postings')).toBe(1);
      expect(await ledgerTotal(ctx)).toBe(0);
    });

    it('le balayage rattrape un webhook perdu', async () => {
      const bookingId = await awaitingPayment();
      const { charge } = await pay(bookingId);
      fakeProvider(ctx).settle(charge.providerReference, ProviderStatus.Succeeded);
      const { body } = await ctx
        .http()
        .post('/admin/payments/maintenance/sweep')
        .set(bearer(admin.accessToken))
        .expect(200);
      expect(body.chargesChecked).toBe(1);
      const { body: booking } = await getBooking(ctx, renter, bookingId).expect(200);
      expect(booking.status).toBe('CONFIRMED');
    });
  });

  describe('critère : les échecs sont gérés et journalisés (MFC-06A §6, §8)', () => {
    it('paiement refusé : tentative historisée, le locataire relance', async () => {
      const bookingId = await awaitingPayment();
      const { paymentId } = await pay(bookingId);
      await simulate(ctx, admin, paymentId, 'failure').expect(200);
      expect(await chargeOf(ctx, paymentId)).toMatchObject({
        status: 'FAILED',
        failureReason: 'SIMULATED_FAILURE',
      });
      expect(subjectsOf(ctx, renter)).toContain('Paiement refusé');
      const retry = await pay(bookingId);
      expect(retry.paymentId).not.toBe(paymentId);
      await simulate(ctx, admin, retry.paymentId, 'success').expect(200);
      const { body: history } = await ctx
        .http()
        .get('/me/payments/transactions?type=CHARGE')
        .set(bearer(renter.accessToken))
        .expect(200);
      expect(history.items.map((item: { status: string }) => item.status).sort()).toEqual([
        'FAILED',
        'SUCCEEDED',
      ]);
    });

    it('échéance dépassée : PENDING → TIMEOUT, la réservation expire sans « paiement refusé »', async () => {
      const bookingId = await awaitingPayment();
      const { paymentId, charge } = await pay(bookingId);
      ctx.clock.advanceHours(2);
      await runPaymentJob(ctx, PaymentJob.VerifyCharge, charge.id);
      expect((await chargeOf(ctx, paymentId)).status).toBe('TIMEOUT');
      const { body: booking } = await getBooking(ctx, renter, bookingId).expect(200);
      expect(booking.status).toBe('EXPIRED');
      expect(subjectsOf(ctx, renter)).not.toContain('Paiement refusé');
    });

    it('paiement confirmé après l’échéance : encaissé, puis remboursé intégralement', async () => {
      const bookingId = await awaitingPayment();
      const { paymentId, charge } = await pay(bookingId);
      ctx.clock.advanceHours(2);
      await runPaymentJob(ctx, PaymentJob.VerifyCharge, charge.id);
      const { body } = await simulate(ctx, admin, paymentId, 'success').expect(200);
      expect(body.outcome).toBe('REFUNDED_LATE_PAYMENT');
      const [refund] = await refundsOfBooking(ctx, bookingId);
      expect(refund).toMatchObject({ kind: 'REFUND', amount: 120_000, status: 'REQUESTED' });
      await simulate(ctx, admin, refund.bookingPaymentId, 'settlement').expect(200);
      expect(await chargeOf(ctx, paymentId)).toMatchObject({
        status: 'REFUNDED',
        refundedAmount: 120_000,
      });
      const { body: summary } = await summaryOf(ctx, admin, bookingId).expect(200);
      expect(summary.owner.balance).toBe(0);
      expect(summary.deposit.held).toBe(0);
      expect(await ledgerTotal(ctx)).toBe(0);
    });
  });

  describe('administration (MFC-06A §9)', () => {
    it('l’administration annule une session en attente ; le locataire peut repayer', async () => {
      const bookingId = await awaitingPayment();
      const { charge } = await pay(bookingId);
      const support = await staff(ctx, 'SUPPORT');
      await ctx
        .http()
        .post(`/admin/payments/charges/${charge.id}/cancel`)
        .set(bearer(support.accessToken))
        .expect(403);
      const { body } = await ctx
        .http()
        .post(`/admin/payments/charges/${charge.id}/cancel`)
        .set(bearer(admin.accessToken))
        .expect(200);
      expect(body).toMatchObject({ status: 'CANCELLED', failureReason: 'CANCELLED_BY_ADMIN' });
      const retry = await pay(bookingId);
      expect(retry.charge.status).toBe('PENDING');
      expect(await securityEventTypes(ctx)).toContain('PAYMENT_ADMIN_ACTION');
    });

    it('le support revérifie une opération auprès du prestataire', async () => {
      const bookingId = await awaitingPayment();
      const { charge } = await pay(bookingId);
      fakeProvider(ctx).settle(charge.providerReference, ProviderStatus.Succeeded);
      const support = await staff(ctx, 'SUPPORT');
      const { body } = await ctx
        .http()
        .post(`/admin/payments/charges/${charge.id}/verify`)
        .set(bearer(support.accessToken))
        .expect(200);
      expect(body).toEqual({ status: 'SUCCEEDED', outcome: 'CONFIRMED' });
    });

    it('le locataire n’accède ni au back-office ni aux simulations', async () => {
      const bookingId = await awaitingPayment();
      const { paymentId, charge } = await pay(bookingId);
      await simulate(ctx, renter, paymentId, 'success').expect(403);
      await ctx
        .http()
        .post(`/admin/payments/charges/${charge.id}/verify`)
        .set(bearer(renter.accessToken))
        .expect(403);
    });
  });
});
