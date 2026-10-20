import { BookingJob } from '../src/modules/bookings/ports/booking-scheduler';
import { PaymentJob } from '../src/modules/payments/ports/payment-scheduler';
import { bearer, RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  eventTypes,
  getBooking,
  handover,
  inHours,
  readyRenter,
  runJob,
  simulate,
} from './support/bookings';
import { staff } from './support/kyc';
import {
  chargesOfBooking,
  count,
  ledgerTotal,
  refundParts,
  refundsOfBooking,
  runPaymentJob,
  summaryOf,
} from './support/payments';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

describe('MFC-06C Caution (séquestre, D-001)', () => {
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

  const readings = { mileageKm: 85_000, fuelLevelPercent: 75 };

  const completed = async (damage = false): Promise<string> => {
    const { id } = (await confirmedBooking(
      ctx,
      { renter, owner, admin },
      { vehicleId, startAt: inHours(ctx, 2), endAt: inHours(ctx, 50) },
    )) as { id: string };
    await handover(ctx, 'check-in', { renter, owner }, id, readings);
    await act(ctx, owner, id, 'check-out', {
      ...readings,
      damageReported: damage,
      notes: damage ? 'Rétroviseur cassé' : undefined,
    }).expect(200);
    await act(ctx, renter, id, 'check-out', readings).expect(200);
    return id;
  };

  const resolve = (bookingId: string, retainedDepositAmount: number) =>
    ctx
      .http()
      .post(`/admin/bookings/${bookingId}/dispute/resolve`)
      .set(bearer(admin.accessToken))
      .send({ retainedDepositAmount, comment: 'Facture de réparation fournie' })
      .expect(200);

  it('la caution est encaissée avec la location et conservée au séquestre', async () => {
    const id = await completed();
    const { body: summary } = await summaryOf(ctx, renter, id).expect(200);
    expect(summary.deposit).toEqual({ collected: 50_000, released: 0, retained: 0, held: 50_000 });
    expect(summary.owner).toBeUndefined();
    const { body: ownerView } = await summaryOf(ctx, owner, id).expect(200);
    expect(ownerView.owner.balance).toBe(52_500);
  });

  describe('critère : libération automatique sans litige (RG-PAY-04)', () => {
    it('restituée après le délai de contestation : remboursement au locataire, journal soldé', async () => {
      const id = await completed();
      ctx.clock.advanceHours(48);
      await runJob(ctx, BookingJob.DepositRelease, id);
      const [settlement] = await refundsOfBooking(ctx, id);
      expect(settlement).toMatchObject({
        kind: 'DEPOSIT_SETTLEMENT',
        status: 'REQUESTED',
        amount: 50_000,
        retainedAmount: 0,
      });
      expect(ctx.paymentScheduler.find(PaymentJob.ExecuteRefund, settlement.id)).toBeDefined();
      await runPaymentJob(ctx, PaymentJob.ExecuteRefund, settlement.id);
      expect((await refundParts(ctx, settlement.id)).map((part) => part.status)).toEqual([
        'SUBMITTED',
      ]);
      await simulate(ctx, admin, settlement.bookingPaymentId, 'settlement').expect(200);
      const [done] = await refundsOfBooking(ctx, id);
      expect(done.status).toBe('REFUNDED');
      const { body: summary } = await summaryOf(ctx, renter, id).expect(200);
      expect(summary.deposit).toEqual({
        collected: 50_000,
        released: 50_000,
        retained: 0,
        held: 0,
      });
      expect((await chargesOfBooking(ctx, id))[0]).toMatchObject({
        status: 'PARTIALLY_REFUNDED',
        refundedAmount: 50_000,
      });
      expect(await eventTypes(ctx, renter, id)).toContain('DEPOSIT_SETTLED');
      expect(await count(ctx, 'receipts', `type = 'REFUND_RECEIPT'`)).toBe(1);
      expect(await ledgerTotal(ctx)).toBe(0);
    });
  });

  describe('critère : retenues justifiées et historisées (MFC-06C §6, WF-14)', () => {
    it('retenue partielle : le reste rendu au locataire, la retenue due au propriétaire', async () => {
      const id = await completed(true);
      const { body: disputed } = await getBooking(ctx, renter, id).expect(200);
      expect(disputed.status).toBe('DISPUTED');
      await resolve(id, 20_000);
      const [settlement] = await refundsOfBooking(ctx, id);
      expect(settlement).toMatchObject({ amount: 30_000, retainedAmount: 20_000 });
      await simulate(ctx, admin, settlement.bookingPaymentId, 'settlement').expect(200);
      const { body: summary } = await summaryOf(ctx, owner, id).expect(200);
      expect(summary.deposit).toEqual({
        collected: 50_000,
        released: 30_000,
        retained: 20_000,
        held: 0,
      });
      expect(summary.owner).toMatchObject({
        earned: 52_500,
        depositRetained: 20_000,
        balance: 72_500,
      });
      expect(await ledgerTotal(ctx)).toBe(0);
    });

    it('retenue totale : rien à reverser au locataire, clôturée sans prestataire', async () => {
      const id = await completed(true);
      await resolve(id, 50_000);
      const [settlement] = await refundsOfBooking(ctx, id);
      expect(settlement).toMatchObject({ amount: 0, retainedAmount: 50_000 });
      await runPaymentJob(ctx, PaymentJob.ExecuteRefund, settlement.id);
      expect((await refundsOfBooking(ctx, id))[0].status).toBe('REFUNDED');
      expect(await refundParts(ctx, settlement.id)).toEqual([]);
      expect(await eventTypes(ctx, renter, id)).toContain('DEPOSIT_SETTLED');
      const { body: summary } = await summaryOf(ctx, admin, id).expect(200);
      expect(summary.owner.depositRetained).toBe(50_000);
      expect(await count(ctx, 'receipts', `type = 'REFUND_RECEIPT'`)).toBe(0);
    });

    it('litige ouvert : la caution reste gelée (RG-PAY-05)', async () => {
      const id = await completed(true);
      ctx.clock.advanceHours(72);
      await runJob(ctx, BookingJob.DepositRelease, id);
      expect(await refundsOfBooking(ctx, id)).toEqual([]);
      const { body: summary } = await summaryOf(ctx, renter, id).expect(200);
      expect(summary.deposit.held).toBe(50_000);
    });
  });
});
