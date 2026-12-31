import type { Response } from 'supertest';
import { bearer, RegisteredAccount } from './support/accounts';
import {
  bookableVehicle,
  confirmedBooking,
  inHours,
  readyRenter,
  requestBooking,
} from './support/bookings';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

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
});
