import { bearer, RegisteredAccount } from './accounts';
import { fakeProvider, ProviderOperation, ProviderStatus, webhook } from './payments';
import { TestContext } from './test-app';

export const wallet = (
  ctx: TestContext,
  account: RegisteredAccount,
  method: 'get' | 'post' | 'patch',
  path = '',
  body?: Record<string, unknown>,
) => {
  const call = ctx.http()[method](`/me/wallet${path}`).set(bearer(account.accessToken));
  return body ? call.send(body) : call;
};

export const balanceOf = async (ctx: TestContext, account: RegisteredAccount): Promise<number> =>
  (await wallet(ctx, account, 'get').expect(200)).body.balance as number;

/** Rechargement demandé puis confirmé par le prestataire simulé. */
export async function fundWallet(
  ctx: TestContext,
  account: RegisteredAccount,
  amount: number,
  fees = 0,
): Promise<string> {
  const { body } = await wallet(ctx, account, 'post', '/top-ups', {
    amount,
    operator: 'MTN',
  }).expect(201);
  await settleTopUp(ctx, body.id as string, fees);
  return body.id as string;
}

/** Le prestataire simulé confirme le rechargement [topUpId]. */
export async function settleTopUp(ctx: TestContext, topUpId: string, fees = 0): Promise<void> {
  const reference = `FAKE-CH-${topUpId}`;
  fakeProvider(ctx).settle(reference, ProviderStatus.Succeeded, { fees });
  await webhook(ctx, ProviderOperation.Charge, reference).expect(200);
}
