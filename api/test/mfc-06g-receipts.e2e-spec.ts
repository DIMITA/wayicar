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
import { refundsOfBooking, sweepPayments } from './support/payments';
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

  describe('factures et avoirs', () => {
    const invoices = async (account: RegisteredAccount) =>
      (await ctx.http().get('/me/invoices').set(bearer(account.accessToken)).expect(200)).body
        .items as ReceiptItem[];
    const manage = (
      account: RegisteredAccount,
      id: string,
      action: string,
      body: Record<string, unknown> = {},
    ) =>
      ctx
        .http()
        .post(`/admin/receipts/${id}/${action}`)
        .set(bearer(account.accessToken))
        .send(body);

    it('facture la location au locataire et la commission au propriétaire, hors caution', async () => {
      const booking = await book(72);
      const year = ctx.clock.now().getUTCFullYear();
      expect(await invoices(renter)).toMatchObject([
        {
          number: `FA-${year}-000001`,
          type: 'CLIENT_INVOICE',
          amount: 70_000,
          details: {
            bookingReference: booking.reference,
            lines: [{ kind: 'RENTAL', amount: 70_000 }],
          },
        },
      ]);
      expect(await invoices(owner)).toMatchObject([
        { number: `FC-${year}-000001`, type: 'COMMISSION_INVOICE', amount: 17_500 },
      ]);
    });

    it('critère : un remboursement émet un avoir qui cite la facture d’origine', async () => {
      const booking = await book(200);
      const [invoice] = await invoices(renter);
      const [commission] = await invoices(owner);
      await act(ctx, renter, booking.id, 'cancel', { reason: 'CHANGE_OF_PLANS' }).expect(200);
      const [refund] = await refundsOfBooking(ctx, booking.id);
      await simulate(ctx, admin, refund.bookingPaymentId, 'settlement').expect(200);
      expect((await invoices(renter))[0]).toMatchObject({
        type: 'CLIENT_CREDIT_NOTE',
        amount: 70_000,
        details: { references: [invoice.number] },
      });
      expect((await invoices(owner))[0]).toMatchObject({
        type: 'COMMISSION_CREDIT_NOTE',
        amount: 17_500,
        details: { references: [commission.number] },
      });
    });

    it('télécharge le PDF ; un tiers ne le peut pas', async () => {
      await book(72);
      const [invoice] = await invoices(renter);
      const download = (account: RegisteredAccount) =>
        ctx.http().get(`/me/receipts/${invoice.id}/pdf`).set(bearer(account.accessToken));
      const file = await download(renter).expect(200);
      expect(file.headers['content-type']).toBe('application/pdf');
      expect((file.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
      await download(owner).expect(404);
    });

    it('le support renvoie un document par e-mail, le locataire non', async () => {
      await book(72);
      const [invoice] = await invoices(renter);
      const support = await staff(ctx, 'SUPPORT');
      await manage(renter, invoice.id, 'send').expect(403);
      ctx.messages.failing = true;
      expect((await manage(support, invoice.id, 'send').expect(502)).body.code).toBe(
        'RECEIPT_NOT_SENT',
      );
      ctx.messages.failing = false;
      expect((await manage(support, invoice.id, 'send').expect(200)).body.status).toBe('SENT');
      const mail = ctx.messages.messagesTo(renter.email).at(-1)!;
      expect(mail.subject).toContain(invoice.number);
      expect(mail.attachments).toMatchObject([{ filename: `${invoice.number}.pdf` }]);
    });

    it('envoi automatique, une fois, quand l’administration l’active', async () => {
      const setting = (value: number) =>
        ctx
          .http()
          .patch('/admin/settings/payments.autoSendReceipts')
          .set(bearer(admin.accessToken))
          .send({ value });
      const attachments = () =>
        ctx.messages.messagesTo(renter.email).filter((message) => message.attachments);
      await book(72);
      await sweepPayments(ctx);
      expect(attachments()).toHaveLength(0);
      await setting(1).expect(200);
      await sweepPayments(ctx);
      await sweepPayments(ctx);
      expect(attachments()).toHaveLength(2);
      await setting(0).expect(200);
    });

    it('l’administrateur annule une facture par un avoir, et la refait si besoin', async () => {
      await book(72);
      const [invoice] = await invoices(renter);
      const support = await staff(ctx, 'SUPPORT');
      const request = { reason: 'Nom du client erroné', reissue: true };
      await manage(support, invoice.id, 'cancel', request).expect(403);
      const { body } = await manage(admin, invoice.id, 'cancel', request).expect(200);
      expect(body.creditNote).toMatchObject({
        amount: 70_000,
        details: { references: [invoice.number], reason: request.reason },
      });
      expect(body.replacement).toMatchObject({ type: 'CLIENT_INVOICE', amount: 70_000 });
      expect((await manage(admin, invoice.id, 'cancel', request).expect(409)).body.code).toBe(
        'RECEIPT_NOT_CANCELLABLE',
      );
      const { body: found } = await ctx
        .http()
        .get(`/admin/receipts?search=${invoice.number}`)
        .set(bearer(support.accessToken))
        .expect(200);
      expect(found.items).toMatchObject([{ id: invoice.id, status: 'CANCELLED' }]);
      const { body: summary } = await ctx
        .http()
        .get('/admin/receipts/summary')
        .set(bearer(support.accessToken))
        .expect(200);
      expect(summary.issued).toMatchObject({ CLIENT_INVOICE: 2, CLIENT_CREDIT_NOTE: 1 });
    });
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
