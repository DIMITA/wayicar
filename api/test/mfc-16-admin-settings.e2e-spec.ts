import { AdministrableSettingsService } from '../src/settings/administrable-settings.service';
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

describe('MFC-16 Réglages modifiables par l’administration (D-094)', () => {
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
    expect(body).toEqual([
      expect.objectContaining({ key: COMMISSION, value: 25, defaultValue: 25, min: 0, max: 100 }),
      expect.objectContaining({ key: PAYOUT_DELAY, value: 24, defaultValue: 24, min: 0, max: 720 }),
    ]);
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
    expect((await change('auth.passwordMinLength', 1).expect(404)).body.code).toBe(
      'SETTING_NOT_FOUND',
    );
    expect((await change('toString', 1).expect(404)).body.code).toBe('SETTING_NOT_FOUND');
  });

  it('réserve la modification à l’administrateur', async () => {
    const support = await staff(ctx, 'SUPPORT');
    await ctx.http().get('/admin/settings').set(asUser(support)).expect(200);
    await change(COMMISSION, 10, support).expect(403);
    const renter = await readyRenter(ctx, admin);
    await ctx.http().get('/admin/settings').set(asUser(renter)).expect(403);
  });
});
