import { bearer, RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  inHours,
  readyRenter,
  requestBooking,
  subjectsOf,
} from './support/bookings';
import { staff } from './support/kyc';
import { count } from './support/payments';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';
import { fundWallet, wallet } from './support/wallet';
import { AdministrableSettingsService } from '../src/settings/administrable-settings.service';

describe('MFC-06H Fraude et conformité', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let support: RegisteredAccount;
  let renter: RegisteredAccount;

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
    support = await staff(ctx, 'SUPPORT');
    renter = await readyRenter(ctx, admin);
  });
  afterAll(() => ctx.app.close());

  const setting = (key: string, value: unknown) =>
    ctx
      .http()
      .patch(`/admin/settings/${key}`)
      .set(bearer(admin.accessToken))
      .send({ value })
      .expect(200);
  const compliance = (
    account: RegisteredAccount,
    method: 'get' | 'post',
    path: string,
    body?: Record<string, unknown>,
  ) => {
    const call = ctx.http()[method](`/admin/compliance/${path}`).set(bearer(account.accessToken));
    return body ? call.send(body) : call;
  };
  const withdraw = (amount: number) =>
    wallet(ctx, renter, 'post', '/withdrawals', { amount, operator: 'MTN' });
  const openAlert = async () =>
    (await compliance(support, 'get', `alerts?userId=${renter.id}`).expect(200)).body.items[0] as {
      id: string;
      status: string;
      signals: string[];
      blockedAmount: number;
    };
  const move = (account: RegisteredAccount, id: string, body: Record<string, unknown>) =>
    compliance(account, 'post', `alerts/${id}/status`, { note: 'Contrôle du dossier', ...body });

  /** Compte neuf qui retire aussitôt un gros montant rechargé. */
  const blockedWithdrawal = async () => {
    await setting('risk.unusualAmount', 50_000);
    await fundWallet(ctx, renter, 100_000);
    expect((await withdraw(100_000).expect(409)).body.code).toBe('COMPLIANCE_HOLD');
    return openAlert();
  };

  it('laisse passer une opération ordinaire', async () => {
    await fundWallet(ctx, renter, 20_000);
    expect(await count(ctx, 'compliance_alerts')).toBe(0);
  });

  it('applique le seuil du pays du compte, sinon le seuil général', async () => {
    await setting('risk.unusualAmountByCountry', { SN: 1_000, BJ: 500_000 });
    await setting('risk.unusualAmount', 1_000);
    await fundWallet(ctx, renter, 20_000);
    expect(await count(ctx, 'compliance_alerts')).toBe(0);
    await setting('risk.unusualAmountByCountry', { SN: 500_000 });
    await fundWallet(ctx, renter, 20_000);
    expect((await openAlert()).signals).toContain('UNUSUAL_AMOUNT');
  });

  it('surveille sans bloquer un comportement seulement inhabituel', async () => {
    await fundWallet(ctx, renter, 20_000);
    await withdraw(10_000).expect(201);
    expect(await openAlert()).toMatchObject({
      status: 'UNDER_WATCH',
      level: 'ALERT',
      signals: ['FAST_WITHDRAWAL', 'NEW_ACCOUNT'],
      blockedAmount: 0,
    });
    const { body } = await ctx
      .http()
      .get('/me/compliance')
      .set(bearer(renter.accessToken))
      .expect(200);
    expect(body).toEqual({ status: 'NONE' });
  });

  it('bloque une opération critique, prévient, et garde une seule alerte ouverte', async () => {
    const alert = await blockedWithdrawal();
    await withdraw(100_000).expect(409);
    expect(await count(ctx, 'wallet_withdrawals')).toBe(0);
    expect(await count(ctx, 'compliance_alerts')).toBe(1);
    expect(await openAlert()).toMatchObject({ id: alert.id, blockedAmount: 200_000 });
    expect(subjectsOf(ctx, renter).filter((s) => s === 'Opération en attente')).toHaveLength(1);
  });

  it('un faux positif levé par l’administrateur débloque l’opération', async () => {
    const { id } = await blockedWithdrawal();
    await move(renter, id, { status: 'IN_REVIEW' }).expect(403);
    await compliance(support, 'post', `alerts/${id}/assign`).expect(200);
    await move(support, id, { status: 'IN_REVIEW' }).expect(200);
    const closing = { status: 'CLOSED', decision: 'CLEARED' };
    await move(support, id, closing).expect(403);
    expect((await move(admin, id, { status: 'CLOSED' }).expect(422)).body.code).toBe(
      'COMPLIANCE_DECISION_REQUIRED',
    );
    const { body } = await move(admin, id, closing).expect(200);
    expect(body.history.map((event: { action: string }) => event.action)).toEqual([
      'SIGNAL_RAISED',
      'OPERATION_BLOCKED',
      'ASSIGNED',
      'IN_REVIEW',
      'CLOSED',
    ]);
    expect(subjectsOf(ctx, renter)).toContain('Vérification terminée');
    await withdraw(100_000).expect(201);
    expect((await move(admin, id, { status: 'IN_REVIEW' }).expect(409)).body.code).toBe(
      'COMPLIANCE_TRANSITION_FORBIDDEN',
    );
  });

  it('demander des documents retient toutes les opérations, paiement d’une réservation compris', async () => {
    const owner = await verifiedOwner(ctx, admin);
    const vehicleId = await bookableVehicle(ctx, owner, admin, { depositAmount: 50_000 });
    const { body: booking } = await requestBooking(ctx, renter, {
      vehicleId,
      startAt: inHours(ctx, 48),
      endAt: inHours(ctx, 96),
    }).expect(201);
    await act(ctx, owner, booking.id, 'accept').expect(200);
    const { id } = await blockedWithdrawal();
    await move(support, id, {
      status: 'ACTION_REQUIRED',
      note: 'Envoyez un justificatif de revenus',
    }).expect(200);
    expect(subjectsOf(ctx, renter)).toContain('Documents demandés');
    const { body } = await act(ctx, renter, booking.id, 'payment', { operator: 'MTN' }).expect(409);
    expect(body.code).toBe('COMPLIANCE_HOLD');
    expect(await count(ctx, 'payment_transactions')).toBe(0);
  });

  it('suspend le compte, puis le réactive si le doute est levé', async () => {
    const { id } = await blockedWithdrawal();
    await move(support, id, { status: 'ACCOUNT_SUSPENDED' }).expect(403);
    await move(admin, id, { status: 'ACCOUNT_SUSPENDED' }).expect(200);
    const statusOf = async () =>
      (
        await ctx.dataSource.query<{ status: string }[]>('SELECT status FROM users WHERE id = $1', [
          renter.id,
        ])
      )[0].status;
    expect(await statusOf()).toBe('SUSPENDED');
    await move(admin, id, { status: 'CLOSED', decision: 'CLEARED' }).expect(200);
    expect(await statusOf()).toBe('ACTIVE');
  });

  it('exporte un rapport et des indicateurs ; le journal ne se modifie pas', async () => {
    await blockedWithdrawal();
    const { body: summary } = await compliance(support, 'get', 'summary').expect(200);
    expect(summary).toMatchObject({ total: 1, open: 1, blockedAmount: 100_000 });
    const path = 'report?from=2020-01-01T00:00:00Z&to=2100-01-01T00:00:00Z';
    await compliance(support, 'get', path).expect(403);
    const { text } = await compliance(admin, 'get', path).expect(200);
    expect(text).toContain(renter.id);
    await expect(
      ctx.dataSource.query(`UPDATE compliance_alert_events SET note = 'x'`),
    ).rejects.toThrow('compliance_alert_events est en ajout seul');
  });
});
