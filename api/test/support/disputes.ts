import { bearer, RegisteredAccount } from './accounts';
import { TestContext } from './test-app';

export interface DisputeParties {
  admin: RegisteredAccount;
  renter: RegisteredAccount;
  owner: RegisteredAccount;
}

export const asStaff = (account: RegisteredAccount) => bearer(account.accessToken);

export async function disputeIdOf(
  ctx: TestContext,
  staff: RegisteredAccount,
  bookingId: string,
): Promise<string> {
  const { body } = await ctx
    .http()
    .get('/admin/disputes')
    .query({ bookingId })
    .set(asStaff(staff))
    .expect(200);
  return (body.items as { id: string }[])[0].id;
}

export const staffAction = (
  ctx: TestContext,
  staff: RegisteredAccount,
  id: string,
  action: string,
  body: object = {},
) => ctx.http().post(`/admin/disputes/${id}/${action}`).set(asStaff(staff)).send(body);

export const partyAction = (
  ctx: TestContext,
  account: RegisteredAccount,
  id: string,
  action: string,
  body: object = {},
) => ctx.http().post(`/disputes/${id}/${action}`).set(bearer(account.accessToken)).send(body);

/** Instruction express : prise en charge, recommandation, validation par l'administration. */
export async function decideDispute(
  ctx: TestContext,
  admin: RegisteredAccount,
  bookingId: string,
  decision: { type: string; ownerCompensation: number; renterRefund?: number },
): Promise<string> {
  const id = await disputeIdOf(ctx, admin, bookingId);
  await staffAction(ctx, admin, id, 'assign').expect(200);
  await staffAction(ctx, admin, id, 'recommend', {
    ...decision,
    reason: 'Facture de réparation fournie et photos concordantes.',
  }).expect(200);
  await staffAction(ctx, admin, id, 'validate').expect(200);
  return id;
}

/**
 * Litige tranché par une retenue sur la caution (MFC-11D), acceptée par les deux parties : la
 * décision s'exécute aussitôt.
 */
export async function resolveDispute(
  ctx: TestContext,
  parties: DisputeParties,
  bookingId: string,
  retained: number,
  depositAmount: number,
): Promise<string> {
  const type =
    retained === 0
      ? 'AMICABLE'
      : retained >= depositAmount
        ? 'FULL_RETENTION'
        : 'PARTIAL_RETENTION';
  const id = await decideDispute(ctx, parties.admin, bookingId, {
    type,
    ownerCompensation: retained,
  });
  await partyAction(ctx, parties.renter, id, 'accept').expect(200);
  await partyAction(ctx, parties.owner, id, 'accept').expect(200);
  return id;
}
