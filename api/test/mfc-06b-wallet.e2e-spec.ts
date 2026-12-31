import { AdministrableSettingsService } from '../src/settings/administrable-settings.service';
import { PaymentJob } from '../src/modules/payments/ports/payment-scheduler';
import { bearer, RegisteredAccount, registerAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  getBooking,
  handover,
  inHours,
  readyRenter,
  requestBooking,
  subjectsOf,
} from './support/bookings';
import { staff } from './support/kyc';
import {
  chargeOf,
  count,
  fakeProvider,
  ledgerTotal,
  ProviderOperation,
  ProviderStatus,
  runPaymentJob,
  setPayoutAccount,
  summaryOf,
  sweepPayments,
  webhook,
} from './support/payments';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';
import { balanceOf, fundWallet, wallet } from './support/wallet';

describe('MFC-06B Wallet utilisateur', () => {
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
  afterEach(async () => expect(await ledgerTotal(ctx)).toBe(0));
  afterAll(() => ctx.app.close());

  const dates = () => ({ vehicleId, startAt: inHours(ctx, 48), endAt: inHours(ctx, 96) });

  /** Demande acceptée, 120 000 FCFA à payer (70 000 de location, 50 000 de caution). */
  const accepted = async (): Promise<string> => {
    const { body } = await requestBooking(ctx, renter, dates()).expect(201);
    await act(ctx, owner, body.id, 'accept').expect(200);
    return body.id as string;
  };

  const payWithWallet = async (bookingId: string) => {
    const { body } = await act(ctx, renter, bookingId, 'payment', { operator: 'WALLET' }).expect(
      200,
    );
    const charge = await chargeOf(ctx, body.id as string);
    await runPaymentJob(ctx, PaymentJob.VerifyCharge, charge.id);
    return charge;
  };

  const adminWallet = (
    actor: RegisteredAccount,
    method: 'get' | 'post',
    path: string,
    body: Record<string, unknown> = {},
  ) => {
    const call = ctx.http()[method](`/admin/wallets/${path}`).set(bearer(actor.accessToken));
    return method === 'post' ? call.send(body) : call;
  };

  it('donne à chacun un seul wallet, vide au départ', async () => {
    const [first, second] = await Promise.all([
      wallet(ctx, renter, 'get'),
      wallet(ctx, renter, 'get'),
    ]);
    expect([first.status, second.status]).toEqual([200, 200]);
    expect(first.body).toMatchObject({
      status: 'ACTIVE',
      balance: 0,
      currency: 'XOF',
      refundToWallet: false,
      payoutToWallet: false,
    });
    expect(await count(ctx, 'wallets', '"userId" = $1', [renter.id])).toBe(1);
    await ctx.http().get('/me/wallet').expect(401);
  });

  describe('rechargement', () => {
    it('crédite le montant payé une seule fois, frais à la charge de Wayicar', async () => {
      const id = await fundWallet(ctx, renter, 50_000, 950);
      await webhook(ctx, ProviderOperation.Charge, `FAKE-CH-${id}`).expect(200);
      await sweepPayments(ctx);

      expect(await balanceOf(ctx, renter)).toBe(50_000);
      expect(subjectsOf(ctx, renter)).toContain('Wallet crédité');
      const { body } = await wallet(ctx, renter, 'get', '/operations').expect(200);
      expect(body.items).toEqual([
        expect.objectContaining({ type: 'WALLET_TOP_UP', amount: 50_000, balanceAfter: 50_000 }),
      ]);
      const receipts = await ctx
        .http()
        .get('/me/receipts')
        .set(bearer(renter.accessToken))
        .expect(200);
      expect(receipts.body.items[0]).toMatchObject({ type: 'TOP_UP_RECEIPT', amount: 50_000 });
    });

    it('ne crédite rien si le prestataire refuse, contredit le montant ou ne confirme pas', async () => {
      const open = async () =>
        (
          await wallet(ctx, renter, 'post', '/top-ups', { amount: 10_000, operator: 'MTN' }).expect(
            201,
          )
        ).body.id as string;
      const refused = await open();
      fakeProvider(ctx).settle(`FAKE-CH-${refused}`, ProviderStatus.Failed);
      await webhook(ctx, ProviderOperation.Charge, `FAKE-CH-${refused}`).expect(200);
      const odd = await open();
      fakeProvider(ctx).settle(`FAKE-CH-${odd}`, ProviderStatus.Succeeded, { amount: 1 });
      await webhook(ctx, ProviderOperation.Charge, `FAKE-CH-${odd}`).expect(200);
      const forgotten = await open();
      ctx.clock.advance(31 * 60_000);
      await sweepPayments(ctx);

      expect(await balanceOf(ctx, renter)).toBe(0);
      const statusOf = async (id: string) =>
        (await wallet(ctx, renter, 'get', `/top-ups/${id}`).expect(200)).body.status as string;
      expect(await statusOf(refused)).toBe('FAILED');
      expect(await statusOf(forgotten)).toBe('TIMEOUT');
      await wallet(ctx, owner, 'get', `/top-ups/${refused}`).expect(404);
    });

    it('applique les plafonds, rechargements en attente compris', async () => {
      const topUp = (amount: number) =>
        wallet(ctx, renter, 'post', '/top-ups', { amount, operator: 'MTN' });
      expect((await topUp(499).expect(422)).body.code).toBe('WALLET_AMOUNT_OUT_OF_RANGE');
      expect((await topUp(500_001).expect(422)).body.code).toBe('WALLET_AMOUNT_OUT_OF_RANGE');
      for (let n = 0; n < 4; n += 1) await topUp(500_000).expect(201);
      expect((await topUp(500).expect(422)).body.code).toBe('WALLET_BALANCE_CAP_EXCEEDED');
    });
  });

  describe('paiement d’une réservation', () => {
    it('débite le wallet et confirme la réservation, reçu compris', async () => {
      await fundWallet(ctx, renter, 150_000);
      const id = await accepted();
      const charge = await payWithWallet(id);

      expect((await getBooking(ctx, renter, id)).body.status).toBe('CONFIRMED');
      expect(await balanceOf(ctx, renter)).toBe(30_000);
      expect(await chargeOf(ctx, charge.bookingPaymentId)).toMatchObject({
        status: 'SUCCEEDED',
        provider: 'wallet',
        method: 'WALLET',
      });
      expect(subjectsOf(ctx, renter)).toContain('Wallet débité');
      const { body } = await summaryOf(ctx, admin, id).expect(200);
      expect(body.collected.total).toBe(120_000);
      expect(body.deposit.held).toBe(50_000);
    });

    it('refuse un solde insuffisant et laisse payer autrement', async () => {
      await fundWallet(ctx, renter, 100_000);
      const id = await accepted();
      const { body } = await act(ctx, renter, id, 'payment', { operator: 'WALLET' }).expect(422);
      expect(body).toMatchObject({
        code: 'WALLET_BALANCE_INSUFFICIENT',
        details: { missing: 20_000 },
      });
      expect(await balanceOf(ctx, renter)).toBe(100_000);
      await act(ctx, renter, id, 'payment', { operator: 'MTN' }).expect(200);
    });

    it('ne laisse pas dépenser deux fois le même solde', async () => {
      await fundWallet(ctx, renter, 150_000);
      const id = await accepted();
      const other = await bookableVehicle(ctx, owner, admin, { depositAmount: 50_000 });
      const { body } = await requestBooking(ctx, renter, {
        vehicleId: other,
        startAt: inHours(ctx, 120),
        endAt: inHours(ctx, 168),
      }).expect(201);
      await act(ctx, owner, body.id, 'accept').expect(200);
      const answers = await Promise.all(
        [id, body.id as string].map((booking) =>
          act(ctx, renter, booking, 'payment', { operator: 'WALLET' }),
        ),
      );
      expect(answers.map((answer) => answer.status).sort()).toEqual([200, 422]);
      expect(await balanceOf(ctx, renter)).toBe(30_000);
    });

    it('rembourse sur le wallet, tout de suite, ce qui a été payé avec le wallet', async () => {
      await fundWallet(ctx, renter, 120_000);
      const id = await accepted();
      await payWithWallet(id);
      await act(ctx, owner, id, 'cancel', { reason: 'VEHICLE_UNAVAILABLE' }).expect(200);
      await sweepPayments(ctx);
      expect(await balanceOf(ctx, renter)).toBe(120_000);
    });
  });

  it('rembourse sur le wallet un paiement Mobile Money si le locataire l’a choisi', async () => {
    await wallet(ctx, renter, 'patch', '', { refundToWallet: true }).expect(200);
    const { id } = await confirmedBooking(ctx, { renter, owner, admin }, dates());
    await act(ctx, owner, id, 'cancel', { reason: 'VEHICLE_UNAVAILABLE' }).expect(200);
    await sweepPayments(ctx);
    expect(await balanceOf(ctx, renter)).toBe(120_000);
    const { body } = await wallet(ctx, renter, 'get', '/operations?type=WALLET_REFUND').expect(200);
    expect(body.items[0]).toMatchObject({ bookingId: id, amount: 120_000 });
  });

  it('verse les revenus sur le wallet du propriétaire qui l’a choisi, sans compte Mobile Money', async () => {
    await wallet(ctx, owner, 'patch', '', { payoutToWallet: true }).expect(200);
    const { id } = await confirmedBooking(ctx, { renter, owner, admin }, dates());
    ctx.clock.advanceHours(48);
    await handover(ctx, 'check-in', { renter, owner }, id, {
      mileageKm: 85_000,
      fuelLevelPercent: 75,
    });
    ctx.clock.advanceHours(48);
    await handover(ctx, 'check-out', { renter, owner }, id, {
      mileageKm: 85_200,
      fuelLevelPercent: 75,
    });
    await sweepPayments(ctx);
    expect(await balanceOf(ctx, owner)).toBe(52_500);
    expect(await count(ctx, 'payouts', `status = 'PAID' AND operator = 'WALLET'`)).toBe(1);
  });

  describe('retrait', () => {
    const withdraw = (account: RegisteredAccount, amount: number) =>
      wallet(ctx, account, 'post', '/withdrawals', { amount, operator: 'MTN' });

    const settle = async (id: string, status: ProviderStatus) => {
      fakeProvider(ctx).settle(`FAKE-PO-${id}`, status);
      await webhook(ctx, ProviderOperation.Payout, `FAKE-PO-${id}`).expect(200);
    };

    it('réserve le montant puis le verse au numéro vérifié du compte', async () => {
      await fundWallet(ctx, renter, 80_000);
      const { body } = await withdraw(renter, 30_000).expect(201);
      expect(body).toMatchObject({ status: 'IN_PROGRESS', amount: 30_000 });
      expect(body.phoneMasked).not.toContain(renter.phone);
      expect(await balanceOf(ctx, renter)).toBe(50_000);
      await settle(body.id, ProviderStatus.Succeeded);
      expect(await balanceOf(ctx, renter)).toBe(50_000);
      expect(subjectsOf(ctx, renter)).toContain('Retrait effectué');
    });

    it('rend le montant si le prestataire refuse', async () => {
      await fundWallet(ctx, renter, 80_000);
      const { body } = await withdraw(renter, 30_000).expect(201);
      await settle(body.id, ProviderStatus.Failed);
      await settle(body.id, ProviderStatus.Failed);
      expect(await balanceOf(ctx, renter)).toBe(80_000);
      expect(subjectsOf(ctx, renter)).toContain('Retrait refusé');
    });

    it('utilise les coordonnées de versement du propriétaire quand elles existent', async () => {
      await setPayoutAccount(ctx, owner);
      await fundWallet(ctx, owner, 20_000);
      const { body } = await withdraw(owner, 10_000).expect(201);
      const { body: account } = await ctx
        .http()
        .get('/me/payout-account')
        .set(bearer(owner.accessToken))
        .expect(200);
      expect(body.phoneMasked).toBe(account.phoneMasked);
    });

    it('exige une identité vérifiée et respecte le plafond de 24 heures', async () => {
      const newcomer = await registerAccount(ctx);
      await fundWallet(ctx, newcomer, 10_000);
      expect((await withdraw(newcomer, 5_000).expect(403)).body.code).toBe('KYC_REQUIRED');

      await fundWallet(ctx, renter, 500_000);
      await fundWallet(ctx, renter, 500_000);
      await withdraw(renter, 500_000).expect(201);
      expect((await withdraw(renter, 500).expect(422)).body.code).toBe(
        'WALLET_WITHDRAWAL_CAP_EXCEEDED',
      );
      ctx.clock.advanceHours(25);
      await withdraw(renter, 500).expect(201);
    });
  });

  describe('avoirs (MFC-06D)', () => {
    const grantCredit = async (amount: number, validityDays?: number) => {
      const second = await staff(ctx, 'ADMIN');
      const { body } = await adminWallet(admin, 'post', `${renter.id}/credits`, {
        amount,
        reason: 'Geste commercial',
        ...(validityDays && { validityDays }),
      }).expect(201);
      await adminWallet(admin, 'post', `adjustments/${body.id}/approve`).expect(403);
      await adminWallet(second, 'post', `adjustments/${body.id}/approve`).expect(200);
      await adminWallet(second, 'post', `adjustments/${body.id}/approve`).expect(409);
    };
    const view = async () =>
      (await wallet(ctx, renter, 'get').expect(200)).body as {
        credits: { expiresAt: string }[];
      } & Record<string, unknown>;

    it('crédite un avoir à dépenser, jamais à retirer', async () => {
      await fundWallet(ctx, renter, 10_000);
      await grantCredit(5_000);
      const body = await view();
      expect(body).toMatchObject({ balance: 15_000, withdrawable: 10_000 });
      expect(body.credits).toMatchObject([{ remaining: 5_000, reason: 'Geste commercial' }]);
      expect(subjectsOf(ctx, renter)).toContain('Vous avez un avoir');
      const refused = await wallet(ctx, renter, 'post', '/withdrawals', {
        amount: 10_001,
        operator: 'MTN',
      }).expect(422);
      expect(refused.body.code).toBe('WALLET_BALANCE_INSUFFICIENT');
      await wallet(ctx, renter, 'post', '/withdrawals', { amount: 10_000, operator: 'MTN' }).expect(
        201,
      );
      expect(await view()).toMatchObject({ balance: 5_000, withdrawable: 0 });
    });

    it('fait expirer ce qui n’a pas été dépensé, une seule fois', async () => {
      await fundWallet(ctx, renter, 10_000);
      await grantCredit(5_000, 30);
      ctx.clock.advanceHours(29 * 24);
      await sweepPayments(ctx);
      expect(await balanceOf(ctx, renter)).toBe(15_000);
      ctx.clock.advanceHours(25);
      await sweepPayments(ctx);
      await sweepPayments(ctx);
      expect(await view()).toMatchObject({ balance: 10_000, withdrawable: 10_000, credits: [] });
      expect(subjectsOf(ctx, renter)).toContain('Avoir expiré');
    });

    it('annuler une réservation payée avec un avoir rend l’avoir, pas de l’argent', async () => {
      await fundWallet(ctx, renter, 100_000);
      await grantCredit(20_000, 1);
      const id = await accepted();
      await payWithWallet(id);
      expect(await view()).toMatchObject({ balance: 0, credits: [] });
      ctx.clock.advanceHours(25);
      await act(ctx, owner, id, 'cancel', { reason: 'VEHICLE_UNAVAILABLE' }).expect(200);
      await sweepPayments(ctx);
      const body = await view();
      expect(body).toMatchObject({ balance: 120_000, withdrawable: 100_000 });
      expect(new Date(body.credits[0].expiresAt).getTime()).toBeGreaterThan(
        ctx.clock.now().getTime(),
      );
      const { body: totals } = await adminWallet(admin, 'get', 'summary').expect(200);
      expect(totals.credits).toEqual({ granted: 20_000, expired: 0 });
    });
  });

  describe('administration', () => {
    it('ajuste un solde avec deux administrateurs différents', async () => {
      const second = await staff(ctx, 'ADMIN');
      const support = await staff(ctx, 'SUPPORT');
      const body = { amount: 5_000, reason: 'Geste commercial' };
      await adminWallet(support, 'post', `${renter.id}/adjustments`, body).expect(403);
      const { body: adjustment } = await adminWallet(
        admin,
        'post',
        `${renter.id}/adjustments`,
        body,
      ).expect(201);
      expect(await balanceOf(ctx, renter)).toBe(0);
      const approve = `adjustments/${adjustment.id}/approve`;
      expect((await adminWallet(admin, 'post', approve).expect(403)).body.code).toBe(
        'SECOND_PERSON_REQUIRED',
      );
      await adminWallet(second, 'post', approve).expect(200);
      await adminWallet(second, 'post', approve).expect(409);
      expect(await balanceOf(ctx, renter)).toBe(5_000);

      const { body: debit } = await adminWallet(admin, 'post', `${renter.id}/adjustments`, {
        amount: -5_001,
        reason: 'Correction',
      }).expect(201);
      expect(
        (await adminWallet(second, 'post', `adjustments/${debit.id}/approve`).expect(422)).body
          .code,
      ).toBe('WALLET_BALANCE_INSUFFICIENT');
      await adminWallet(second, 'post', `adjustments/${debit.id}/reject`).expect(200);
      expect(await balanceOf(ctx, renter)).toBe(5_000);
    });

    it('suspend un wallet : plus aucun débit, l’argent dû arrive quand même', async () => {
      await fundWallet(ctx, renter, 120_000);
      const id = await accepted();
      await payWithWallet(id);
      await adminWallet(admin, 'post', `${renter.id}/status`, {
        status: 'SUSPENDED',
        reason: 'Contrôle en cours',
      }).expect(200);
      expect(subjectsOf(ctx, renter)).toContain('Wallet suspendu');
      expect(
        (
          await wallet(ctx, renter, 'post', '/withdrawals', {
            amount: 500,
            operator: 'MTN',
          }).expect(409)
        ).body.code,
      ).toBe('WALLET_UNAVAILABLE');
      await act(ctx, owner, id, 'cancel', { reason: 'VEHICLE_UNAVAILABLE' }).expect(200);
      await sweepPayments(ctx);
      expect(await balanceOf(ctx, renter)).toBe(120_000);
      const closing = await adminWallet(admin, 'post', `${renter.id}/status`, {
        status: 'CLOSED',
        reason: 'Demande du client',
      }).expect(409);
      expect(closing.body.code).toBe('WALLET_NOT_EMPTY');
    });

    it('montre un wallet au support et les totaux à l’équipe', async () => {
      const support = await staff(ctx, 'SUPPORT');
      await fundWallet(ctx, renter, 40_000);
      const { body } = await adminWallet(support, 'get', renter.id).expect(200);
      expect(body).toMatchObject({ balance: 40_000, status: 'ACTIVE' });
      expect(body.operations.items).toHaveLength(1);
      const { body: totals } = await adminWallet(support, 'get', 'summary').expect(200);
      expect(totals).toMatchObject({ totalBalance: 40_000, topUps: { count: 1, amount: 40_000 } });
      await adminWallet(renter, 'get', 'summary').expect(403);
    });
  });
});
