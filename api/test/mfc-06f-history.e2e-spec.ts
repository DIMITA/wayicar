import { bearer, RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  inHours,
  MOBILE_MONEY,
  readyRenter,
  requestBooking,
  simulate,
} from './support/bookings';
import { staff } from './support/kyc';
import { refundsOfBooking, summaryOf } from './support/payments';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

describe('MFC-06F Historique des transactions', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let vehicleId: string;
  let bookingId: string;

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
    // Un paiement refusé, un paiement réussi, puis une annulation remboursée à 50 %.
    const { body } = await requestBooking(ctx, renter, {
      vehicleId,
      startAt: inHours(ctx, 72),
      endAt: inHours(ctx, 120),
    }).expect(201);
    bookingId = body.id as string;
    await act(ctx, owner, bookingId, 'accept').expect(200);
    const { body: failed } = await act(ctx, renter, bookingId, 'payment', MOBILE_MONEY).expect(200);
    await simulate(ctx, admin, failed.id as string, 'failure').expect(200);
    const { body: paid } = await act(ctx, renter, bookingId, 'payment', MOBILE_MONEY).expect(200);
    await simulate(ctx, admin, paid.id as string, 'success').expect(200);
    await act(ctx, renter, bookingId, 'cancel', { reason: 'CHANGE_OF_PLANS' }).expect(200);
  });
  afterAll(() => ctx.app.close());

  const list = (account: RegisteredAccount, query = '') =>
    ctx.http().get(`/me/payments/transactions${query}`).set(bearer(account.accessToken));

  describe('critère : chaque transaction est consultable avec son détail', () => {
    it('le locataire voit ses encaissements et remboursements, du plus récent au plus ancien', async () => {
      const { body } = await list(renter).expect(200);
      expect(body.total).toBe(3);
      expect(
        body.items.map((item: { type: string; state: string }) => [item.type, item.state]),
      ).toEqual([
        ['REFUND', 'PENDING'],
        ['CHARGE', 'SUCCEEDED'],
        ['CHARGE', 'FAILED'],
      ]);
      expect(body.items[1]).toMatchObject({
        amount: 120_000,
        currency: 'XOF',
        bookingId,
        operator: 'MTN',
        providerReference: expect.stringMatching(/^FAKE-CH-/) as string,
      });
      expect(body.items[1].phoneMasked).toContain('**');
    });

    it('les références de réservation et de paiement sont traçables', async () => {
      const { body } = await list(renter).expect(200);
      const reference = body.items[0].bookingReference as string;
      expect(reference).toMatch(/^WC-/);
      const { body: summary } = await summaryOf(ctx, renter, bookingId).expect(200);
      expect(summary.reference).toBe(reference);
      expect(summary.charges).toHaveLength(2);
      expect(summary.refunds).toHaveLength(1);
    });
  });

  describe('détail d’une transaction (GET /me/payments/transactions/:id)', () => {
    const detail = (account: RegisteredAccount, id: string) =>
      ctx.http().get(`/me/payments/transactions/${id}`).set(bearer(account.accessToken));

    it('reprend l’élément de l’historique et le détail de l’opération', async () => {
      const { body } = await list(renter).expect(200);
      const [refund, charge] = body.items as { id: string }[];
      const { body: chargeDetail } = await detail(renter, charge.id).expect(200);
      expect(chargeDetail).toMatchObject({ ...charge, type: 'CHARGE' });
      expect(chargeDetail.details).toMatchObject({
        lines: [
          { kind: 'RENTAL', amount: 70_000 },
          { kind: 'DEPOSIT', amount: 50_000 },
        ],
        method: 'MOBILE_MONEY',
      });
      const { body: refundDetail } = await detail(renter, refund.id).expect(200);
      expect(refundDetail).toMatchObject({ ...refund, type: 'REFUND', operator: null });
      expect(refundDetail.details).toMatchObject({
        reason: expect.any(String),
        parts: expect.any(Array),
      });
    });

    it('404 pour la transaction d’un autre utilisateur ou inconnue', async () => {
      const { body } = await list(renter).expect(200);
      const { body: error } = await detail(owner, body.items[1].id).expect(404);
      expect(error.code).toBe('PAYMENT_NOT_FOUND');
      await detail(renter, '00000000-0000-4000-8000-000000000000').expect(404);
      await detail(renter, 'pas-un-uuid').expect(400);
    });
  });

  describe('opérateurs Mobile Money proposés (GET /payments/operators)', () => {
    it('code et libellé, depuis le paramètre payments.mobileMoneyOperators, sans compte', async () => {
      const { body } = await ctx.http().get('/payments/operators').expect(200);
      expect(body).toEqual([
        { code: 'MTN', label: 'MTN Mobile Money' },
        { code: 'MOOV', label: 'Moov Money' },
      ]);
    });
  });

  describe('critère : les filtres retournent des résultats cohérents', () => {
    it('par type, statut, réservation et période ; pagination', async () => {
      expect((await list(renter, '?type=CHARGE').expect(200)).body.total).toBe(2);
      expect((await list(renter, '?type=CHARGE&status=FAILED').expect(200)).body.total).toBe(1);
      expect((await list(renter, `?bookingId=${bookingId}`).expect(200)).body.total).toBe(3);
      const future = new Date(Date.now() + 3_600_000).toISOString();
      expect((await list(renter, `?from=${future}`).expect(200)).body.total).toBe(0);
      const { body: page } = await list(renter, '?page=2&pageSize=2').expect(200);
      expect(page).toMatchObject({ total: 3, page: 2, pageSize: 2 });
      expect(page.items).toHaveLength(1);
      const { body } = await list(renter, '?type=WALLET').expect(400);
      expect(JSON.stringify(body.message)).toContain('Type inconnu');
    });
  });

  describe('règle : chacun n’accède qu’à ses propres transactions', () => {
    it('ni le propriétaire ni un tiers ne voient les paiements du locataire', async () => {
      expect((await list(owner).expect(200)).body.total).toBe(0);
      const stranger = await readyRenter(ctx, admin);
      expect((await list(stranger).expect(200)).body.total).toBe(0);
      await summaryOf(ctx, stranger, bookingId).expect(404);
      const { body: ownerView } = await summaryOf(ctx, owner, bookingId).expect(200);
      expect(ownerView.charges).toBeUndefined();
      await ctx
        .http()
        .get('/admin/payments/transactions')
        .set(bearer(renter.accessToken))
        .expect(403);
    });

    it('le support consulte toutes les transactions, filtrables par utilisateur', async () => {
      const support = await staff(ctx, 'SUPPORT');
      const { body } = await ctx
        .http()
        .get(`/admin/payments/transactions?userId=${renter.id}`)
        .set(bearer(support.accessToken))
        .expect(200);
      expect(body.total).toBe(3);
      const { body: refunds } = await ctx
        .http()
        .get('/admin/payments/transactions?type=REFUND')
        .set(bearer(support.accessToken))
        .expect(200);
      expect(refunds.items[0]).toMatchObject({ amount: 85_000 });
    });
  });

  describe('critère : les exports reprennent les données affichées', () => {
    it('CSV point-virgule, UTF-8, mêmes filtres', async () => {
      const response = await ctx
        .http()
        .get('/me/payments/transactions/export?type=CHARGE')
        .set(bearer(renter.accessToken))
        .expect(200);
      expect(response.headers['content-type']).toContain('text/csv');
      const lines = response.text.trim().split('\n');
      expect(lines[0]).toBe(
        'date;type;statut;etat;montant;devise;reservation;operateur;numero;reference_prestataire',
      );
      expect(lines).toHaveLength(3);
      expect(lines[1]).toContain(';CHARGE;SUCCEEDED;SUCCEEDED;120000;XOF;WC-');
    });
  });

  it('un remboursement terminé apparaît réussi, l’encaissement remboursé', async () => {
    const [refund] = await refundsOfBooking(ctx, bookingId);
    await simulate(ctx, admin, refund.bookingPaymentId, 'settlement').expect(200);
    const { body } = await list(renter, '?type=REFUND').expect(200);
    expect(body.items[0]).toMatchObject({ status: 'REFUNDED', state: 'SUCCEEDED' });
    const { body: charges } = await list(renter, '?type=CHARGE&status=PARTIALLY_REFUNDED').expect(
      200,
    );
    expect(charges.items[0].state).toBe('REFUNDED');
  });

  it('les transactions d’un autre locataire restent séparées', async () => {
    const other = await readyRenter(ctx, admin);
    await confirmedBooking(
      ctx,
      { renter: other, owner, admin },
      { vehicleId, startAt: inHours(ctx, 200), endAt: inHours(ctx, 248) },
    );
    expect((await list(other).expect(200)).body.total).toBe(1);
    expect((await list(renter).expect(200)).body.total).toBe(3);
  });
});
