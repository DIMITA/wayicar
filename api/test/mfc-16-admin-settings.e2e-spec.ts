import { ADMINISTRABLE_SETTINGS } from '../src/settings/administrable-settings';
import { AdministrableSettingsService } from '../src/settings/administrable-settings.service';
import { PeriodicTasks } from '../src/common/jobs/periodic-tasks';
import { RegisteredAccount } from './support/accounts';
import {
  bookableVehicle,
  getBooking,
  inHours,
  readyRenter,
  requestBooking,
} from './support/bookings';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, verifiedOwner } from './support/vehicles';

const COMMISSION = 'payments.commissionPercent';
const PAYOUT_DELAY = 'payments.payoutDelayHours';

describe('MFC-16 Réglages modifiables par l’administration', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    await ctx.app.get(AdministrableSettingsService).reload();
    admin = await staff(ctx, 'ADMIN');
  });
  afterAll(() => ctx.app.close());

  const change = (key: string, value: unknown, actor = admin) =>
    ctx.http().patch(`/admin/settings/${key}`).set(asUser(actor)).send({ value });

  it('liste les réglages avec leur valeur, leur défaut et leurs bornes', async () => {
    const { body } = await ctx.http().get('/admin/settings').set(asUser(admin)).expect(200);
    expect(body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: COMMISSION, value: 25, defaultValue: 25, min: 0, max: 100 }),
        expect.objectContaining({ key: PAYOUT_DELAY, value: 0, defaultValue: 0, min: 0, max: 720 }),
        expect.objectContaining({ key: 'payments.minPayoutAmount', value: 1 }),
        expect.objectContaining({ key: 'payments.payoutIntervalHours', value: 0 }),
        expect.objectContaining({ key: 'payments.refundApprovalThreshold', value: 0 }),
        expect.objectContaining({ key: 'bookings.paymentDeadlineMinutes', value: 60 }),
        expect.objectContaining({ key: 'vehicles.minDepositAmount', value: 5_000 }),
        expect.objectContaining({ key: 'wallet.minTopUpAmount', value: 500 }),
        expect.objectContaining({ key: 'risk.blockScore', value: 80, min: 1, max: 100 }),
      ]),
    );
    expect(body).toHaveLength(Object.keys(ADMINISTRABLE_SETTINGS).length);
  });

  it('applique la commission aux nouvelles réservations seulement (RG-PAY-03)', async () => {
    const owner = await verifiedOwner(ctx, admin);
    const renter = await readyRenter(ctx, admin);
    const vehicleId = await bookableVehicle(ctx, owner, admin);
    const book = async (from: number) => {
      const { body } = await requestBooking(ctx, renter, {
        vehicleId,
        startAt: inHours(ctx, from),
        endAt: inHours(ctx, from + 48),
      }).expect(201);
      return body.id as string;
    };
    const commissionOf = async (id: string) => {
      const [row] = await ctx.dataSource.query<{ commissionPercent: number }[]>(
        `SELECT "commissionPercent" FROM bookings WHERE id = $1`,
        [id],
      );
      return row.commissionPercent;
    };

    const before = await book(72);
    await change(COMMISSION, 10).expect(200);
    const after = await book(240);

    expect(await commissionOf(before)).toBe(25);
    expect(await commissionOf(after)).toBe(10);
    await getBooking(ctx, owner, after).expect(200);
  });

  it('conserve la valeur après un redémarrage', async () => {
    await change(PAYOUT_DELAY, 48).expect(200);
    const settings = ctx.app.get(AdministrableSettingsService);
    await settings.reload();
    expect(settings.get(PAYOUT_DELAY)).toBe(48);
  });

  it('historise chaque changement avec son auteur', async () => {
    await change(COMMISSION, 10).expect(200);
    await change(COMMISSION, 15).expect(200);
    const { body } = await ctx
      .http()
      .get(`/admin/settings/${COMMISSION}/history`)
      .set(asUser(admin))
      .expect(200);
    expect(body).toEqual([
      expect.objectContaining({ from: 10, to: 15, actorId: admin.id }),
      expect.objectContaining({ from: 25, to: 10, actorId: admin.id }),
    ]);
  });

  it('refuse une valeur incohérente et un réglage non administrable', async () => {
    expect((await change(COMMISSION, 140).expect(422)).body.code).toBe('SETTING_INVALID');
    expect((await change('otp.ttlMinutes', 1).expect(404)).body.code).toBe('SETTING_NOT_FOUND');
    expect((await change('toString', 1).expect(404)).body.code).toBe('SETTING_NOT_FOUND');
  });

  it('réserve la modification à l’administrateur', async () => {
    const support = await staff(ctx, 'SUPPORT');
    await ctx.http().get('/admin/settings').set(asUser(support)).expect(200);
    await change(COMMISSION, 10, support).expect(403);
    const renter = await readyRenter(ctx, admin);
    await ctx.http().get('/admin/settings').set(asUser(renter)).expect(403);
  });

  describe('version complète (MFC-16)', () => {
    const http = (method: 'get' | 'post' | 'delete' | 'patch', path: string, body?: object) =>
      ctx.http()[method](path).set(asUser(admin)).send(body);

    it('modifie des listes et des référentiels, visibles aussitôt dans l’app', async () => {
      await change('catalog.cities', ['Cotonou', 'Parakou']).expect(200);
      await change('catalog.models', { Toyota: ['Hiace'] }).expect(200);
      const { body } = await ctx.http().get('/config').expect(200);
      expect(body).toMatchObject({ cities: ['Cotonou', 'Parakou'], models: { Toyota: ['Hiace'] } });
      await change('catalog.cities', ['Cotonou', 'Cotonou']).expect(422);
      await change('auth.allowedPhoneCountries', ['BJ', 'FR']).expect(422);
      await change('vehicles.categories', ['suv']).expect(422);
    });

    it('refuse de retirer une catégorie utilisée et un minimum au-dessus du maximum', async () => {
      const owner = await verifiedOwner(ctx, admin);
      await bookableVehicle(ctx, owner, admin);
      const { body } = await change('vehicles.categories', ['PICKUP']).expect(409);
      expect(body.code).toBe('SETTING_IN_USE');
      await change('wallet.minTopUpAmount', 900_000).expect(422);
    });

    it('contrôle les paliers de remboursement', async () => {
      const tiers = [{ minHoursBeforeStart: 48, refundPercent: 100 }];
      const key = 'bookings.cancellationPolicies';
      await change(key, { FLEXIBLE: tiers, MODERATE: tiers, STRICT: tiers }).expect(200);
      const rising = [
        { minHoursBeforeStart: 48, refundPercent: 10 },
        { minHoursBeforeStart: 24, refundPercent: 90 },
      ];
      await change(key, { FLEXIBLE: rising, MODERATE: tiers, STRICT: tiers }).expect(422);
      await change(key, { FLEXIBLE: tiers }).expect(422);
    });

    it('applique un changement à sa date d’effet, ou l’annule', async () => {
      const key = 'bookings.ownerResponseHours';
      const at = (hours: number) => ({ applyAt: inHours(ctx, hours) });
      await http('patch', `/admin/settings/${key}`, { value: 6, ...at(-1) }).expect(422);
      await http('patch', `/admin/settings/${key}`, { value: 5, ...at(24) }).expect(200);
      await http('patch', `/admin/settings/${key}`, { value: 6, ...at(24) }).expect(200);
      const { body: planned } = await http('get', '/admin/settings/schedules').expect(200);
      expect(planned).toEqual([expect.objectContaining({ key, value: 6 })]);
      const settings = ctx.app.get(AdministrableSettingsService);
      await ctx.app.get(PeriodicTasks).runAll();
      expect(settings.get(key)).toBe(2);
      ctx.clock.advance(25 * 3_600_000);
      await ctx.app.get(PeriodicTasks).runAll();
      expect(settings.get(key)).toBe(6);
      await http('delete', `/admin/settings/schedules/${planned[0].id}`).expect(404);
    });

    it('restaure une version, puis la valeur livrée', async () => {
      const key = 'bookings.ownerResponseHours';
      await change(key, 4).expect(200);
      await change(key, 8).expect(200);
      const { body: history } = await http('get', `/admin/settings/${key}/history`).expect(200);
      const { body: restored } = await http('post', `/admin/settings/${key}/restore`, {
        changeId: history[1].id,
      }).expect(200);
      expect(restored.value).toBe(4);
      const { body } = await http('post', `/admin/settings/${key}/restore`, {}).expect(200);
      expect(body.value).toBe(2);
    });

    it('fait valider un réglage critique par un second administrateur', async () => {
      const second = await staff(ctx, 'ADMIN');
      const { body } = await change(COMMISSION, 12).expect(200);
      expect(body).toMatchObject({ value: 25, approval: { id: expect.any(String) } });
      await ctx
        .http()
        .post(`/admin/approvals/${body.approval.id}/approve`)
        .set(asUser(second))
        .expect(200);
      expect(ctx.app.get(AdministrableSettingsService).get(COMMISSION)).toBe(12);
    });

    it('ferme une fonction et exporte la configuration', async () => {
      await change('features.companies', false).expect(200);
      const renter = await readyRenter(ctx, admin);
      const { body } = await ctx
        .http()
        .post('/me/companies')
        .set(asUser(renter))
        .send({ name: 'Bénin Transport' })
        .expect(403);
      expect(body.code).toBe('FEATURE_DISABLED');
      const { body: exported } = await http('get', '/admin/settings/export').expect(200);
      expect(exported.settings['features.companies']).toBe(false);
    });
  });
});
