import { AddressInfo } from 'node:net';
import { Server } from 'node:http';
import { getContract } from '../support/contracts';
import { submittedDriver } from '../support/kyc';
import { createTestApp, TestContext } from '../support/test-app';
import { createControlServer } from './control-server';

describe('Serveur de contrôle des tests sur appareil', () => {
  let ctx: TestContext;
  let control: Server;
  let base: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    control = createControlServer(ctx);
    await new Promise<void>((resolve) => control.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${(control.address() as AddressInfo).port}`;
  });

  beforeEach(() => call('POST', '/reset'));

  afterAll(async () => {
    await new Promise((resolve) => control.close(resolve));
    await ctx.app.close();
  });

  const call = (method: string, path: string, body?: unknown) =>
    fetch(`${base}${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  it('remet la base à zéro', async () => {
    await ctx.http().post('/auth/registration/start').send({ phone: '+2290197000001' }).expect(202);

    expect((await call('POST', '/reset')).status).toBe(204);

    expect(ctx.messages.sent).toHaveLength(0);
    const [{ count }] = await ctx.dataSource.query(`SELECT count(*)::int AS count FROM users`);
    expect(count).toBe(0);
  });

  it('donne le dernier code envoyé à un numéro', async () => {
    await ctx.http().post('/auth/registration/start').send({ phone: '+2290197000002' }).expect(202);

    const response = await call('GET', `/otp/${encodeURIComponent('+2290197000002')}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ code: ctx.messages.lastCodeFor('+2290197000002') });
  });

  it("répond 404 quand aucun code n'a été envoyé", async () => {
    expect((await call('GET', '/otp/%2B2290197999999')).status).toBe(404);
  });

  it('crée un administrateur et rend ses identifiants', async () => {
    const response = await call('POST', '/fixtures/admin');

    expect(response.status).toBe(201);
    const admin = await response.json();
    const [{ roles }] = await ctx.dataSource.query(
      `SELECT roles::text[] AS roles FROM users WHERE id = $1`,
      [admin.id],
    );
    expect(roles).toContain('ADMIN');
    expect(admin).toEqual(
      expect.objectContaining({ phone: expect.any(String), password: expect.any(String) }),
    );
  });

  it("avance l'horloge de l'API", async () => {
    const before = ctx.clock.now().getTime();

    expect((await call('POST', '/clock/advance', { hours: 3 })).status).toBe(204);

    expect(ctx.clock.now().getTime() - before).toBeGreaterThanOrEqual(3 * 3_600_000);
  });

  it.each([
    ['driver', 'DRIVER'],
    ['owner', 'OWNER'],
  ])('crée un compte %s sans KYC', async (kind, role) => {
    const response = await call('POST', `/fixtures/${kind}`);

    expect(response.status).toBe(201);
    const account = await response.json();
    const [{ roles }] = await ctx.dataSource.query(
      `SELECT roles::text[] AS roles FROM users WHERE id = $1`,
      [account.id],
    );
    expect(roles).toEqual([role]);
  });

  it('prépare un locataire, un propriétaire et une annonce réservable', async () => {
    const response = await call('POST', '/fixtures/marketplace');

    expect(response.status).toBe(201);
    const { renter, owner, vehicleId } = await response.json();
    const { body: vehicle } = await ctx.http().get(`/vehicles/${vehicleId}`).expect(200);
    expect(vehicle.id).toBe(vehicleId);
    expect(renter.phone).not.toBe(owner.phone);
  });

  it.each(['requested', 'confirmed', 'started', 'returned'])(
    'prépare une réservation au stade %s',
    async (stage) => {
      const response = await call('POST', '/fixtures/booking', { stage });

      expect(response.status).toBe(201);
      const { bookingId } = await response.json();
      const [{ status }] = await ctx.dataSource.query(`SELECT status FROM bookings WHERE id = $1`, [
        bookingId,
      ]);
      expect(status).toBe(
        {
          requested: 'PENDING_OWNER',
          confirmed: 'CONFIRMED',
          started: 'IN_PROGRESS',
          returned: 'COMPLETED',
        }[stage],
      );
    },
  );

  it('prépare une réservation payée dont le contrat reste à signer', async () => {
    const response = await call('POST', '/fixtures/booking', { stage: 'paid' });

    expect(response.status).toBe(201);
    const { renter, bookingId } = await response.json();
    const { body: contract } = await getContract(ctx, renter, bookingId).expect(200);
    expect(contract.fullySigned).toBe(false);
  });

  it('valide un dossier KYC transmis depuis l’appareil', async () => {
    const driver = await submittedDriver(ctx);

    expect((await call('POST', '/admin/kyc/approve', { userId: driver.id })).status).toBe(204);

    const [{ status }] = await ctx.dataSource.query(
      `SELECT status FROM kyc_files WHERE "userId" = $1`,
      [driver.id],
    );
    expect(status).toBe('VERIFIED');
  });

  it('confirme le paiement en attente d’une réservation', async () => {
    const { renter, bookingId } = await (
      await call('POST', '/fixtures/booking', { stage: 'accepted' })
    ).json();
    await ctx
      .http()
      .post(`/bookings/${bookingId}/payment`)
      .set({ Authorization: `Bearer ${renter.accessToken}` })
      .send({ operator: 'MTN' })
      .expect(200);

    expect((await call('POST', '/admin/payments/succeed', { bookingId })).status).toBe(204);

    const [{ status }] = await ctx.dataSource.query(`SELECT status FROM bookings WHERE id = $1`, [
      bookingId,
    ]);
    expect(status).toBe('CONFIRMED');
  });

  it('liste les appareils push enregistrés par un utilisateur', async () => {
    const driver = await (await call('POST', '/fixtures/driver')).json();
    await ctx
      .http()
      .post('/me/push-devices')
      .set({ Authorization: `Bearer ${driver.accessToken}` })
      .send({ token: 'jeton-fcm-de-l-emulateur', platform: 'ANDROID' })
      .expect(201);

    const response = await call('GET', `/push-devices/${driver.id}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([
      { platform: 'ANDROID', token: 'jeton-fcm-de-l-emulateur' },
    ]);
  });

  it('répond 404 sur une route inconnue', async () => {
    expect((await call('GET', '/inconnue')).status).toBe(404);
  });
});
