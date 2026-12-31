import { PaymentJob } from '../src/modules/payments/ports/payment-scheduler';
import { AdministrableSettingsService } from '../src/settings/administrable-settings.service';
import { bearer, RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  getBooking,
  inHours,
  MOBILE_MONEY,
  readyRenter,
  simulate,
  subjectsOf,
} from './support/bookings';
import { staff } from './support/kyc';
import {
  chargesOfBooking,
  fakeProvider,
  ledgerTotal,
  ProviderOperation,
  ProviderStatus,
  refundParts,
  refundsOfBooking,
  runPaymentJob,
  securityEventTypes,
  summaryOf,
  webhook,
} from './support/payments';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

describe('MFC-06D Remboursements', () => {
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

  /** 2 jours à 35 000 FCFA, caution 50 000 : 120 000 encaissés. */
  const confirmed = async (startInHours = 72) =>
    (
      (await confirmedBooking(
        ctx,
        { renter, owner, admin },
        { vehicleId, startAt: inHours(ctx, startInHours), endAt: inHours(ctx, startInHours + 48) },
      )) as { id: string }
    ).id;

  const cancel = (id: string) =>
    act(ctx, renter, id, 'cancel', { reason: 'CHANGE_OF_PLANS' }).expect(200);

  /** Demande par un membre du staff, accord d'un autre (WF-32). */
  const decide = (account: RegisteredAccount, requestId: string, verb: 'approve' | 'reject') =>
    ctx
      .http()
      .post(`/admin/payments/refund-requests/${requestId}/${verb}`)
      .set(bearer(account.accessToken))
      .send({});

  const exceptional = (account: RegisteredAccount, id: string, body: Record<string, unknown>) =>
    ctx
      .http()
      .post(`/admin/payments/bookings/${id}/refunds`)
      .set(bearer(account.accessToken))
      .send(body);

  describe('critère : le montant remboursé est conforme aux règles (MFC-06D §6)', () => {
    it('annulation à 50 % : remboursement partiel exécuté, revenu du propriétaire recalculé', async () => {
      const id = await confirmed();
      await cancel(id);
      const [refund] = await refundsOfBooking(ctx, id);
      expect(refund).toMatchObject({ kind: 'REFUND', status: 'REQUESTED', amount: 85_000 });
      await runPaymentJob(ctx, PaymentJob.ExecuteRefund, refund.id);
      const [part] = await refundParts(ctx, refund.id);
      expect(part).toMatchObject({ status: 'SUBMITTED', amount: 85_000 });
      fakeProvider(ctx).settle(part.providerReference, ProviderStatus.Succeeded);
      await webhook(ctx, ProviderOperation.Refund, part.providerReference).expect(200);

      expect((await refundsOfBooking(ctx, id))[0].status).toBe('REFUNDED');
      expect((await chargesOfBooking(ctx, id))[0]).toMatchObject({
        status: 'PARTIALLY_REFUNDED',
        refundedAmount: 85_000,
      });
      const { body: booking } = await getBooking(ctx, renter, id).expect(200);
      expect(booking.payments).toMatchObject({ refundedAmount: 85_000, refundPendingAmount: 0 });
      expect(subjectsOf(ctx, renter)).toContain('Remboursement effectué');
      const { body: summary } = await summaryOf(ctx, owner, id).expect(200);
      expect(summary.refunded).toEqual({
        rental: 35_000,
        serviceFee: 0,
        deposit: 50_000,
        total: 85_000,
      });
      // 50 % de la location conservés, commission de 25 % sur cette part seulement.
      expect(summary.owner).toMatchObject({ earned: 26_250, balance: 26_250 });
      expect(summary.platform.commission).toBe(8_750);
      expect(await ledgerTotal(ctx)).toBe(0);
    });

    it('location prolongée puis annulée : remboursement réparti sur les deux encaissements', async () => {
      const id = await confirmed(240);
      const { body: change } = await act(ctx, renter, id, 'changes', {
        endAt: inHours(ctx, 312),
      }).expect(201);
      await act(ctx, owner, id, `changes/${change.id}/accept`).expect(200);
      const { body: supplement } = await act(
        ctx,
        renter,
        id,
        `changes/${change.id}/payment`,
        MOBILE_MONEY,
      ).expect(200);
      await simulate(ctx, admin, supplement.id, 'success').expect(200);
      await cancel(id);
      const [refund] = await refundsOfBooking(ctx, id);
      expect(refund.amount).toBe(155_000);
      expect((await refundParts(ctx, refund.id)).map((part) => part.amount)).toEqual([
        120_000, 35_000,
      ]);
      await simulate(ctx, admin, refund.bookingPaymentId, 'settlement').expect(200);
      expect((await chargesOfBooking(ctx, id)).map((charge) => charge.status)).toEqual([
        'REFUNDED',
        'REFUNDED',
      ]);
      const { body: summary } = await summaryOf(ctx, admin, id).expect(200);
      expect(summary.owner.balance).toBe(0);
      expect(summary.platform.commission).toBe(0);
      expect(await ledgerTotal(ctx)).toBe(0);
    });
  });

  describe('remboursement exceptionnel (MFC-06D §4, §9)', () => {
    it('le support rembourse une partie de la location ; journalisé et notifié', async () => {
      const id = await confirmed();
      const support = await staff(ctx, 'SUPPORT');
      const { body: asked } = await exceptional(support, id, {
        rentalAmount: 10_000,
        reason: 'SERVICE_ISSUE',
        comment: 'Climatisation en panne',
      }).expect(201);
      expect(asked).toMatchObject({ request: { status: 'PENDING' }, refund: null });
      expect(await refundsOfBooking(ctx, id)).toHaveLength(0);
      const {
        body: { refund: body },
      } = await decide(admin, asked.request.id as string, 'approve').expect(200);
      expect(body).toMatchObject({ kind: 'REFUND', status: 'REQUESTED', amount: 10_000 });
      expect(subjectsOf(ctx, renter)).toContain('Remboursement en cours');
      expect(await securityEventTypes(ctx)).toContain('PAYMENT_ADMIN_ACTION');
      await simulate(ctx, admin, body.paymentId as string, 'settlement').expect(200);
      const { body: summary } = await summaryOf(ctx, owner, id).expect(200);
      expect(summary.owner.balance).toBe(45_000);
      const { body: booking } = await getBooking(ctx, renter, id).expect(200);
      expect(booking.payments.refundedAmount).toBe(10_000);
    });

    it('refuse de rembourser plus que la location encaissée (la caution reste au séquestre)', async () => {
      const id = await confirmed();
      const { body } = await exceptional(admin, id, {
        rentalAmount: 70_001,
        reason: 'GOODWILL',
      }).expect(422);
      expect(body.code).toBe('REFUND_EXCEEDS_COLLECTED');
      expect(body.details.availableRental).toBe(70_000);
    });

    it('double remboursement simultané : un seul accepté', async () => {
      const id = await confirmed();
      const support = await staff(ctx, 'SUPPORT');
      const ask = async () =>
        (await exceptional(support, id, { rentalAmount: 40_000, reason: 'OTHER' }).expect(201)).body
          .request.id as string;
      const requests = [await ask(), await ask()];
      const responses = await Promise.all(requests.map((r) => decide(admin, r, 'approve')));
      expect(responses.map((response) => response.status).sort()).toEqual([200, 422]);
      expect(await refundsOfBooking(ctx, id)).toHaveLength(1);
    });

    it('le demandeur ne valide pas sa propre demande ; une demande refusée est close', async () => {
      const id = await confirmed();
      const support = await staff(ctx, 'SUPPORT');
      const { body } = await exceptional(admin, id, { rentalAmount: 5_000, reason: 'OTHER' });
      const requestId = body.request.id as string;
      expect((await decide(admin, requestId, 'approve').expect(403)).body.code).toBe(
        'SECOND_PERSON_REQUIRED',
      );
      const { body: queue } = await ctx
        .http()
        .get('/admin/payments/refund-requests')
        .set(bearer(support.accessToken))
        .expect(200);
      expect(queue.items).toEqual([
        expect.objectContaining({ id: requestId, rentalAmount: 5_000 }),
      ]);
      await decide(support, requestId, 'reject').expect(200);
      await decide(support, requestId, 'approve').expect(409);
      expect(await refundsOfBooking(ctx, id)).toHaveLength(0);
    });

    it('sous le seuil réglé par l’administration : exécuté aussitôt, sur le cumul', async () => {
      await ctx
        .http()
        .patch('/admin/settings/payments.refundApprovalThreshold')
        .set(bearer(admin.accessToken))
        .send({ value: 10_000 })
        .expect(200);
      const id = await confirmed();
      const small = { rentalAmount: 6_000, reason: 'OTHER' };
      expect((await exceptional(admin, id, small).expect(201)).body.refund.amount).toBe(6_000);
      // Fractionner ne permet pas de contourner la validation.
      expect((await exceptional(admin, id, small).expect(201)).body.refund).toBeNull();
    });

    it('réservé au staff', async () => {
      const id = await confirmed();
      await exceptional(renter, id, { rentalAmount: 1_000, reason: 'OTHER' }).expect(403);
      await exceptional(owner, id, { rentalAmount: 1_000, reason: 'OTHER' }).expect(403);
    });
  });

  describe('échec du remboursement (MFC-06D §8)', () => {
    it('échec chez le prestataire : locataire prévenu, relance par l’administration', async () => {
      const id = await confirmed();
      await cancel(id);
      const [refund] = await refundsOfBooking(ctx, id);
      await runPaymentJob(ctx, PaymentJob.ExecuteRefund, refund.id);
      const [part] = await refundParts(ctx, refund.id);
      fakeProvider(ctx).settle(part.providerReference, ProviderStatus.Failed);
      await webhook(ctx, ProviderOperation.Refund, part.providerReference).expect(200);
      expect((await refundsOfBooking(ctx, id))[0].status).toBe('FAILED');
      expect(subjectsOf(ctx, renter)).toContain('Remboursement retardé');

      const support = await staff(ctx, 'SUPPORT');
      const retryUrl = `/admin/payments/refunds/${refund.id}/retry`;
      await ctx.http().post(retryUrl).set(bearer(support.accessToken)).expect(403);
      const { body } = await ctx.http().post(retryUrl).set(bearer(admin.accessToken)).expect(200);
      expect(body.status).toBe('IN_PROGRESS');
      const parts = await refundParts(ctx, refund.id);
      expect(parts.map((p) => p.status)).toEqual(['FAILED', 'SUBMITTED']);
      await simulate(ctx, admin, refund.bookingPaymentId, 'settlement').expect(200);
      expect((await refundsOfBooking(ctx, id))[0].status).toBe('REFUNDED');
      await ctx.http().post(retryUrl).set(bearer(admin.accessToken)).expect(409);
    });
  });
});
