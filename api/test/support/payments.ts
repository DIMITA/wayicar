import { randomUUID } from 'node:crypto';
import { Response } from 'supertest';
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

export const PAYOUT_ACCOUNT = {
  operator: 'MTN',
  phone: '+2290197000002',
  holderName: 'Koffi Mensah',
};

/** Les codes déjà émis sont vieillis : le délai entre deux envois ne bloque pas le test suivant. */
async function agePayoutCodes(ctx: TestContext, account: RegisteredAccount): Promise<void> {
  await ctx.dataSource.query(
    `UPDATE otp_codes SET "issuedAt" = "issuedAt" - interval '61 minutes'
     WHERE destination = $1 AND purpose = 'PAYOUT_ACCOUNT_CHANGE'`,
    [account.phone],
  );
}

export async function requestPayoutCode(
  ctx: TestContext,
  owner: RegisteredAccount,
  body: Record<string, unknown> = {
    operator: PAYOUT_ACCOUNT.operator,
    phone: PAYOUT_ACCOUNT.phone,
  },
  expectedStatus?: number,
): Promise<Response> {
  await agePayoutCodes(ctx, owner);
  const response = await ctx
    .http()
    .post('/me/payout-account/code')
    .set(bearer(owner.accessToken))
    .send(body);
  if (expectedStatus !== undefined) expect(response.status).toBe(expectedStatus);
  return response;
}

export const putPayoutAccount = (
  ctx: TestContext,
  owner: RegisteredAccount,
  body: Record<string, unknown>,
) => ctx.http().put('/me/payout-account').set(bearer(owner.accessToken)).send(body);

/**
 * Parcours complet (MFC-06E §9) : code SMS envoyé au numéro vérifié du compte pour ces coordonnées,
 * puis enregistrement. Un refus dès l'envoi du code est renvoyé tel quel.
 */
export async function setPayoutAccount(
  ctx: TestContext,
  owner: RegisteredAccount,
  body: { operator: string; phone: string; holderName: string } = PAYOUT_ACCOUNT,
  expectedStatus = 200,
): Promise<Response> {
  const sent = await requestPayoutCode(ctx, owner, { operator: body.operator, phone: body.phone });
  if (sent.status !== 200) {
    expect(sent.status).toBe(expectedStatus);
    return sent;
  }
  return putPayoutAccount(ctx, owner, {
    ...body,
    code: ctx.messages.lastCodeFor(owner.phone),
  }).expect(expectedStatus);
}
