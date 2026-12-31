import type { Response } from 'supertest';
import { bearer, RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  getBooking,
  inHours,
  payBooking,
  readyRenter,
  requestBooking,
  subjectsOf,
} from './support/bookings';
import { staff } from './support/kyc';
import { ledgerTotal, sweepPayments } from './support/payments';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';
import { balanceOf, fundWallet } from './support/wallet';

const COMPANY = {
  name: 'Bénin Logistique',
  registrationNumber: 'RB/COT/20 B 1234',
  taxNumber: '3202012345678',
  address: 'Rue 12, Cotonou',
  billingEmail: 'compta@example.com',
};
const POLICY = { maxDays: 5, maxDailyPrice: null, categories: [], monthlyBudget: null };

describe('WF-40 Comptes entreprise', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let manager: RegisteredAccount;
  let driver: RegisteredAccount;
  let vehicleId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.clock.reset();
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    manager = await readyRenter(ctx, admin);
    driver = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin);
  });
  afterAll(() => ctx.app.close());

  const send = (
    method: 'get' | 'post' | 'put' | 'delete',
    path: string,
    who: RegisteredAccount,
    body?: object,
  ) => ctx.http()[method](path).set(bearer(who.accessToken)).send(body);

  const activeCompany = async (monthlyBudget: number | null = null): Promise<string> => {
    const { body } = await send('post', '/me/companies', manager, COMPANY).expect(201);
    const id = body.id as string;
    await send('post', `/admin/companies/${id}/decision`, admin, { status: 'ACTIVE' }).expect(200);
    const { body: member } = await send('post', `/me/companies/${id}/members`, manager, {
      phone: driver.phone,
      role: 'DRIVER',
      monthlyBudget,
    }).expect(201);
    const path = `/me/companies/invitations/${member.id as string}/accept`;
    await send('post', path, driver).expect(204);
    return id;
  };
  const request = (companyId: string, hours = 72, days = 1) => ({
    vehicleId,
    companyId,
    startAt: inHours(ctx, hours),
    endAt: inHours(ctx, hours + 24 * days),
  });
  const refusal = async (body: ReturnType<typeof request>): Promise<Response['body']> =>
    (await requestBooking(ctx, driver, body).expect(422)).body;

  it('attend la validation de l’administration', async () => {
    const { body } = await send('post', '/me/companies', manager, COMPANY).expect(201);
    expect(body.status).toBe('PENDING');
    await requestBooking(ctx, manager, request(body.id as string)).expect(403);
    await send('post', `/admin/companies/${body.id as string}/decision`, admin, {
      status: 'REJECTED',
    }).expect(400);
    await send('post', '/me/companies', driver, COMPANY).expect(409);
  });

  it('applique la politique et le budget du conducteur', async () => {
    const id = await activeCompany(40_000);
    await send('put', `/me/companies/${id}/policy`, manager, POLICY).expect(200);
    expect((await refusal(request(id, 72, 6))).details).toEqual({ reason: 'MAX_DAYS' });
    await requestBooking(ctx, driver, request(id)).expect(201);
    expect((await refusal(request(id, 120))).details).toEqual({ reason: 'MEMBER_BUDGET' });
  });

  it('réserve les dépenses et réglages aux gestionnaires', async () => {
    const id = await activeCompany();
    await send('get', `/me/companies/${id}`, driver).expect(404);
    await send('put', `/me/companies/${id}/policy`, driver, POLICY).expect(404);
    await send('get', `/me/companies/${id}`, owner).expect(404);
    const { body } = await send('get', `/me/companies/${id}`, manager).expect(200);
    const self = body.members.find((member: { userId: string }) => member.userId === manager.id);
    await send('delete', `/me/companies/${id}/members/${self.id as string}`, manager).expect(409);
  });

  it('facture au nom de l’entreprise et rend un relevé du mois', async () => {
    const id = await activeCompany();
    await confirmedBooking(ctx, { renter: driver, owner, admin }, request(id));
    await requestBooking(ctx, driver, {
      vehicleId,
      startAt: inHours(ctx, 200),
      endAt: inHours(ctx, 224),
    }).expect(201);
    const [{ month }] = await ctx.dataSource.query(
      `SELECT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM') AS month`,
    );
    const { body } = await send('get', `/me/companies/${id}/usage?month=${month}`, manager).expect(
      200,
    );
    expect(body).toMatchObject({ bookings: 1, byDriver: [{ bookings: 1 }] });
    const { text } = await send(
      'get',
      `/me/companies/${id}/statement?month=${month}&format=CSV`,
      manager,
    )
      .buffer(true)
      .parse((response, done) => {
        let text = '';
        response.on('data', (chunk) => (text += String(chunk)));
        response.on('end', () => done(null, text));
      })
      .expect(200)
      .then((response) => ({ text: response.body as string }));
    expect(text).toContain('WC-');
    const recipients = await ctx.dataSource.query(
      `SELECT DISTINCT details->'recipient'->>'name' AS name FROM receipts
        WHERE "userId" = $1 AND details ? 'recipient'`,
      [driver.id],
    );
    for (const { name } of recipients) expect(name).toBe(COMPANY.name);
  });

  describe('facture à échéance (D-105)', () => {
    const DAYS = 24 * 3_600_000;
    const byCompany = { operator: 'COMPANY' };
    const book = async (companyId: string, hours = 72) => {
      const { body } = await requestBooking(ctx, driver, request(companyId, hours)).expect(201);
      await act(ctx, owner, body.id as string, 'accept').expect(200);
      return body.id as string;
    };
    const pay = (id: string) => act(ctx, driver, id, 'payment', byCompany);
    const billing = async (id: string): Promise<Response['body']> =>
      (await send('get', `/me/companies/${id}/billing`, manager).expect(200)).body;

    it('le conducteur ne débourse rien, l’entreprise reçoit une facture puis la règle', async () => {
      const id = await activeCompany();
      const bookingId = await book(id);
      await pay(bookingId).expect(200);
      await sweepPayments(ctx);
      const { body: booking } = await getBooking(ctx, driver, bookingId).expect(200);
      expect(booking.status).toBe('CONFIRMED');
      expect(booking.companyId).toBe(id);
      expect((await getBooking(ctx, owner, bookingId).expect(200)).body.companyId).toBeNull();
      const due = booking.price.totalAmount as number;
      expect(await billing(id)).toMatchObject({ outstanding: due, overdue: false, invoices: [] });
      expect(await ledgerTotal(ctx)).toBe(0);

      ctx.clock.advance(32 * DAYS);
      await sweepPayments(ctx);
      await sweepPayments(ctx);
      const { invoices } = await billing(id);
      expect(invoices).toHaveLength(1);
      const [invoice] = invoices;
      expect(invoice).toMatchObject({ state: 'ISSUED', lines: [expect.any(Object)] });
      expect(subjectsOf(ctx, manager)).toContain(`Facture ${invoice.number as string}`);
      const path = `/me/companies/${id}/invoices/${invoice.id as string}`;
      const pdf = await send('get', `${path}/document`, manager).expect(200);
      expect(pdf.headers['content-type']).toBe('application/pdf');
      await send('get', `${path}/document`, driver).expect(404);

      ctx.clock.advance(31 * DAYS);
      await sweepPayments(ctx);
      expect((await billing(id)).overdue).toBe(true);
      const paid = `/admin/companies/invoices/${invoice.id as string}/paid`;
      await send('post', paid, manager, { reference: 'VIR-1' }).expect(403);
      await send('post', paid, admin, { reference: 'VIR-1' }).expect(200);
      await send('post', paid, admin, { reference: 'VIR-1' }).expect(409);
      expect(await billing(id)).toMatchObject({ overdue: false, invoices: [{ state: 'PAID' }] });
      expect(await ledgerTotal(ctx)).toBe(0);
    });

    it('un gestionnaire règle avec son wallet', async () => {
      const id = await activeCompany();
      await pay(await book(id)).expect(200);
      await sweepPayments(ctx);
      ctx.clock.advance(32 * DAYS);
      await sweepPayments(ctx);
      const [invoice] = (await billing(id)).invoices;
      const path = `/me/companies/${id}/invoices/${invoice.id as string}/pay`;
      await send('post', path, manager).expect(422);
      await fundWallet(ctx, manager, invoice.amount as number);
      expect((await send('post', path, manager).expect(200)).body.state).toBe('PAID');
      expect(await balanceOf(ctx, manager)).toBe(0);
    });

    it('annulation : la dette de l’entreprise baisse, rien ne revient au conducteur', async () => {
      const id = await activeCompany();
      const bookingId = await book(id, 200);
      await pay(bookingId).expect(200);
      await sweepPayments(ctx);
      await act(ctx, driver, bookingId, 'cancel', { reason: 'CHANGE_OF_PLANS' }).expect(200);
      await sweepPayments(ctx);
      expect((await billing(id)).outstanding).toBe(0);
      expect(await balanceOf(ctx, driver)).toBe(0);
    });

    it('refuse au-delà du crédit accordé par l’administration, et hors entreprise', async () => {
      const id = await activeCompany();
      const bookingId = await book(id);
      const limit = { creditLimit: 1_000 };
      await send('put', `/admin/companies/${id}/billing`, manager, limit).expect(403);
      await send('put', `/admin/companies/${id}/billing`, admin, limit).expect(200);
      expect((await pay(bookingId).expect(422)).body.code).toBe('COMPANY_CREDIT_LIMIT');
      await send('put', `/admin/companies/${id}/billing`, admin, { creditLimit: 0 }).expect(200);
      expect((await pay(bookingId).expect(422)).body.code).toBe('COMPANY_BILLING_OFF');
      await payBooking(ctx, driver, admin, bookingId);

      const { body: own } = await requestBooking(ctx, driver, {
        vehicleId,
        startAt: inHours(ctx, 200),
        endAt: inHours(ctx, 224),
      }).expect(201);
      await act(ctx, owner, own.id as string, 'accept').expect(200);
      expect((await pay(own.id as string).expect(422)).body.code).toBe('COMPANY_BILLING_OFF');
    });
  });
});
