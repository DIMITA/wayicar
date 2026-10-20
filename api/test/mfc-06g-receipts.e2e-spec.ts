import { bearer, RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  inHours,
  readyRenter,
  simulate,
} from './support/bookings';
import { staff } from './support/kyc';
import { refundsOfBooking } from './support/payments';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

interface ReceiptItem {
  id: string;
  number: string;
  type: string;
  amount: number;
  details: Record<string, unknown>;
}

describe('MFC-06G Reçus et justificatifs', () => {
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

  const book = async (startInHours: number) =>
    (await confirmedBooking(
      ctx,
      { renter, owner, admin },
      { vehicleId, startAt: inHours(ctx, startInHours), endAt: inHours(ctx, startInHours + 48) },
    )) as { id: string; reference: string };

  const receipts = async (account: RegisteredAccount) =>
    (await ctx.http().get('/me/receipts').set(bearer(account.accessToken)).expect(200)).body as {
      items: ReceiptItem[];
      total: number;
    };

  it('critère : le reçu est généré automatiquement, montants conformes à la transaction', async () => {
    const booking = await book(72);
    const { items } = await receipts(renter);
    const year = ctx.clock.now().getUTCFullYear();
    expect(items).toEqual([
      expect.objectContaining({
        number: `RP-${year}-000001`,
        type: 'PAYMENT_RECEIPT',
        amount: 120_000,
        issuer: 'Wayicar',
        details: expect.objectContaining({
          bookingReference: booking.reference,
          lines: [
            { kind: 'RENTAL', amount: 70_000 },
            { kind: 'DEPOSIT', amount: 50_000 },
          ],
          operator: 'MTN',
        }) as object,
      }),
    ]);
    expect(JSON.stringify(items)).not.toContain(renter.phone);
  });

  it('numérotation unique et chronologique ; le remboursement a sa propre série', async () => {
    await book(72);
    const second = await book(200);
    await act(ctx, renter, second.id, 'cancel', { reason: 'CHANGE_OF_PLANS' }).expect(200);
    const [refund] = await refundsOfBooking(ctx, second.id);
    await simulate(ctx, admin, refund.bookingPaymentId, 'settlement').expect(200);
    const year = ctx.clock.now().getUTCFullYear();
    const numbers = (await receipts(renter)).items.map((receipt) => receipt.number).sort();
    expect(numbers).toEqual([`RP-${year}-000001`, `RP-${year}-000002`, `RR-${year}-000001`]);
  });

  it('chacun ne consulte que ses justificatifs ; le support les consulte tous', async () => {
    await book(72);
    const [receipt] = (await receipts(renter)).items;
    await ctx.http().get(`/me/receipts/${receipt.id}`).set(bearer(renter.accessToken)).expect(200);
    const { body } = await ctx
      .http()
      .get(`/me/receipts/${receipt.id}`)
      .set(bearer(owner.accessToken))
      .expect(404);
    expect(body.code).toBe('RECEIPT_NOT_FOUND');
    const support = await staff(ctx, 'SUPPORT');
    await ctx.http().get(`/me/receipts/${receipt.id}`).set(bearer(support.accessToken)).expect(200);
    expect((await receipts(owner)).total).toBe(0);
  });

  it('règle : un document émis n’est jamais modifié, le journal non plus', async () => {
    await book(72);
    const tamper = (sql: string) => ctx.dataSource.query(sql);
    await expect(tamper('UPDATE receipts SET amount = 1')).rejects.toThrow(
      'receipts est en ajout seul',
    );
    await expect(tamper('UPDATE ledger_entries SET amount = 0')).rejects.toThrow(
      'ledger_entries est en ajout seul',
    );
  });
});
