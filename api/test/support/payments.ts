import { randomUUID } from 'node:crypto';
import { PaymentJobRunner } from '../../src/modules/payments/payment-jobs';
import { PaymentJob } from '../../src/modules/payments/ports/payment-scheduler';
import { FakePaymentProvider } from '../../src/modules/payments/providers/fake-payment-provider';
import {
  PaymentProvider,
  ProviderOperation,
} from '../../src/modules/payments/providers/payment-provider';
import { ProviderStatus } from '../../src/modules/payments/domain/charge-status';
import { bearer, RegisteredAccount } from './accounts';
import { TestContext } from './test-app';

export { ProviderOperation, ProviderStatus };

/** Le prestataire simulé de l'application de test (PAYMENTS_PROVIDER=fake). */
export const fakeProvider = (ctx: TestContext) =>
  ctx.app.get<PaymentProvider, FakePaymentProvider>(PaymentProvider);

/** Notification signée telle que le prestataire l'enverrait. */
export function postWebhook(ctx: TestContext, rawBody: Buffer, headers: Record<string, string>) {
  return ctx
    .http()
    .post('/payments/webhooks/fake')
    .set('Content-Type', 'application/json')
    .set(headers)
    .send(rawBody.toString('utf8'));
}

export function webhook(
  ctx: TestContext,
  operation: ProviderOperation,
  providerReference: string,
  eventId = `evt-${randomUUID()}`,
) {
  const { rawBody, headers } = fakeProvider(ctx).signedWebhook(
    eventId,
    operation,
    providerReference,
  );
  return postWebhook(ctx, rawBody, headers);
}

export interface ChargeRow {
  id: string;
  bookingPaymentId: string;
  status: string;
  providerReference: string;
  refundedAmount: number;
  amount: number;
  expiresAt: Date;
  payerPhoneMasked: string;
  operator: string;
}

export async function chargeOf(ctx: TestContext, bookingPaymentId: string): Promise<ChargeRow> {
  const [row] = await ctx.dataSource.query<ChargeRow[]>(
    `SELECT * FROM payment_transactions WHERE "bookingPaymentId" = $1`,
    [bookingPaymentId],
  );
  return row;
}

export const chargesOfBooking = (ctx: TestContext, bookingId: string) =>
  ctx.dataSource.query<ChargeRow[]>(
    `SELECT * FROM payment_transactions WHERE "bookingId" = $1 ORDER BY "createdAt"`,
    [bookingId],
  );

export interface RefundRow {
  id: string;
  bookingPaymentId: string;
  kind: string;
  status: string;
  amount: number;
  retainedAmount: number;
  failureReason: string | null;
}

export const refundsOfBooking = (ctx: TestContext, bookingId: string) =>
  ctx.dataSource.query<RefundRow[]>(
    `SELECT * FROM payment_refunds WHERE "bookingId" = $1 ORDER BY "createdAt"`,
    [bookingId],
  );

export const refundParts = (ctx: TestContext, refundId: string) =>
  ctx.dataSource.query<{ id: string; status: string; amount: number; providerReference: string }[]>(
    `SELECT * FROM payment_refund_parts WHERE "refundId" = $1 ORDER BY "createdAt"`,
    [refundId],
  );

/** Somme des écritures : nulle si le journal est équilibré. */
export async function ledgerTotal(ctx: TestContext): Promise<number> {
  const [{ total }] = await ctx.dataSource.query<{ total: string | null }[]>(
    `SELECT SUM(amount) AS total FROM ledger_entries`,
  );
  return Number(total ?? 0);
}

export async function count(
  ctx: TestContext,
  table: string,
  where = 'TRUE',
  params: unknown[] = [],
) {
  const [{ n }] = await ctx.dataSource.query<{ n: number }[]>(
    `SELECT COUNT(*)::int AS n FROM ${table} WHERE ${where}`,
    params,
  );
  return n;
}

export const runPaymentJob = (ctx: TestContext, job: PaymentJob, targetId: string) =>
  ctx.app.get(PaymentJobRunner).run(job, targetId);

export const sweepPayments = (ctx: TestContext) => ctx.app.get(PaymentJobRunner).sweep();

export const summaryOf = (ctx: TestContext, account: RegisteredAccount, bookingId: string) =>
  ctx.http().get(`/payments/bookings/${bookingId}`).set(bearer(account.accessToken));

export const securityEventTypes = async (ctx: TestContext): Promise<string[]> =>
  (await ctx.dataSource.query<{ type: string }[]>(`SELECT type FROM security_events`)).map(
    (row) => row.type,
  );

export const simulatePayout = (
  ctx: TestContext,
  admin: RegisteredAccount,
  payoutId: string,
  result: 'success' | 'failure',
) =>
  ctx
    .http()
    .post(`/admin/payments/payouts/${payoutId}/simulate-${result}`)
    .set(bearer(admin.accessToken))
    .send({});

export const setPayoutAccount = (
  ctx: TestContext,
  owner: RegisteredAccount,
  body: Record<string, unknown> = {
    operator: 'MTN',
    phone: '+2290197000002',
    holderName: 'Koffi Mensah',
  },
) => ctx.http().put('/me/payout-account').set(bearer(owner.accessToken)).send(body);
