import type { Response } from 'supertest';
import { AdministrableSettingsService } from '../src/settings/administrable-settings.service';
import { bearer, RegisteredAccount, registerAccount } from './support/accounts';
import {
  bookableVehicle,
  confirmedBooking,
  inHours,
  readyRenter,
  subjectsOf,
} from './support/bookings';
import { staff } from './support/kyc';
import { ledgerTotal, sweepPayments } from './support/payments';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

const DAY_MS = 86_400_000;

describe('WF-37 Parrainage et coupon', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let referrer: RegisteredAccount;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    await ctx.app.get(AdministrableSettingsService).reload();
    ctx.messages.clear();
    ctx.clock.reset();
    admin = await staff(ctx, 'ADMIN');
    referrer = await registerAccount(ctx);
  });
  afterAll(() => ctx.app.close());

  const get = (account: RegisteredAccount, path: string) =>
    ctx.http().get(path).set(bearer(account.accessToken));
  const post = (account: RegisteredAccount, path: string, body: object = {}) =>
    ctx.http().post(path).set(bearer(account.accessToken)).send(body);
  const overview = async (account: RegisteredAccount): Promise<Response['body']> =>
    (await get(account, '/me/referral').expect(200)).body;
  const claim = (account: RegisteredAccount, code: string) =>
    post(account, '/me/referral/claim', { code });
  const balance = async (account: RegisteredAccount) =>
    (await get(account, '/me/wallet').expect(200)).body.balance as number;

  /** Location terminée ; le parcours de restitution a ses propres tests. */
  async function completedBooking(renter: RegisteredAccount, by = owner) {
    const vehicleId = await bookableVehicle(ctx, by, admin);
    const { id } = (await confirmedBooking(
      ctx,
      { renter, owner: by, admin },
      { vehicleId, startAt: inHours(ctx, 72), endAt: inHours(ctx, 96) },
      { signContract: false },
    )) as { id: string };
    await ctx.dataSource.query(`UPDATE bookings SET status = 'COMPLETED' WHERE id = $1`, [id]);
    return id;
  }

  describe('parrainage', () => {
    it('donne un code stable à partager et annonce les avantages', async () => {
      const first = await overview(referrer);
      expect(first).toMatchObject({
        code: expect.stringMatching(/^[A-Z2-9]{8}$/),
        rewards: { referrer: 5_000, referee: 2_000, validityDays: 180 },
        canClaim: true,
        attribution: null,
        referrals: [],
      });
      expect((await overview(referrer)).code).toBe(first.code);
    });

    it('crédite les deux comptes après la première location terminée, une seule fois', async () => {
      owner = await verifiedOwner(ctx, admin);
      const referee = await readyRenter(ctx, admin);
      const { code } = await overview(referrer);
      const { body } = await claim(referee, code.toLowerCase());
      expect(body.attribution).toMatchObject({ status: 'PENDING', amount: 2_000 });

      await sweepPayments(ctx);
      expect(await balance(referrer)).toBe(0);

      await completedBooking(referee);
      await sweepPayments(ctx);
      await sweepPayments(ctx);

      expect(await balance(referrer)).toBe(5_000);
      expect(await balance(referee)).toBe(2_000);
      expect(await overview(referrer)).toMatchObject({
        earned: 5_000,
        referrals: [{ firstName: 'Awa', status: 'REWARDED', amount: 5_000 }],
      });
      expect(subjectsOf(ctx, referrer)).toContain('Vous avez un avoir');
      expect(await ledgerTotal(ctx)).toBe(0);
    });

    it('interdit l’auto-parrainage, direct ou croisé, et une seconde attribution', async () => {
      const referee = await registerAccount(ctx);
      const other = await registerAccount(ctx);
      const { code } = await overview(referrer);
      expect((await claim(referrer, code)).body.code).toBe('REFERRAL_SELF');
      expect((await claim(referee, code)).status).toBe(200);
      expect((await claim(referrer, (await overview(referee)).code)).body.code).toBe(
        'REFERRAL_SELF',
      );
      expect((await claim(referee, (await overview(other)).code)).body.code).toBe(
        'REFERRAL_ALREADY_USED',
      );
      expect((await claim(other, 'ZZZZZZZZ')).body.code).toBe('REFERRAL_CODE_UNKNOWN');
    });

    it('refuse un code saisi trop longtemps après l’inscription', async () => {
      const referee = await registerAccount(ctx);
      const { code } = await overview(referrer);
      await ctx.dataSource.query(`UPDATE users SET "createdAt" = $1 WHERE id = $2`, [
        new Date(Date.now() - 31 * DAY_MS),
        referee.id,
      ]);
      expect((await overview(referee)).canClaim).toBe(false);
      expect((await claim(referee, code)).body.code).toBe('REFERRAL_TOO_LATE');
    });

    it('une location avec son parrain ne déclenche rien', async () => {
      const sponsor = await verifiedOwner(ctx, admin);
      const referee = await readyRenter(ctx, admin);
      await claim(referee, (await overview(sponsor)).code);
      await completedBooking(referee, sponsor);
      await sweepPayments(ctx);
      expect((await overview(referee)).attribution.status).toBe('PENDING');
      expect(await balance(referee)).toBe(0);
    });

    it('un appareil partagé attend la décision d’un administrateur', async () => {
      owner = await verifiedOwner(ctx, admin);
      const support = await staff(ctx, 'SUPPORT');
      const referee = await readyRenter(ctx, admin);
      await claim(referee, (await overview(referrer)).code);
      await ctx.dataSource.query(
        `UPDATE sessions SET ip = '10.0.0.7', "userAgent" = 'Tecno' WHERE "userId" = ANY($1)`,
        [[referee.id, referrer.id]],
      );
      await completedBooking(referee);
      await sweepPayments(ctx);
      expect(await balance(referee)).toBe(0);
      expect((await overview(referee)).attribution.status).toBe('PENDING');

      const { body } = await get(support, '/admin/referrals').expect(200);
      expect(body.items).toHaveLength(1);
      const path = `/admin/referrals/${body.items[0].id}/decision`;
      const decision = { approve: true, reason: 'Conjoints, dossiers vérifiés' };
      await post(support, path, decision).expect(403);
      await post(admin, path, decision).expect(200);
      expect(await balance(referee)).toBe(2_000);
      await post(admin, path, decision).expect(409);
    });

    it('expire sans récompense', async () => {
      const referee = await registerAccount(ctx);
      await claim(referee, (await overview(referrer)).code);
      await ctx.dataSource.query(`UPDATE referrals SET "expiresAt" = now() - interval '1 day'`);
      await sweepPayments(ctx);
      expect((await overview(referee)).attribution.status).toBe('EXPIRED');
    });
  });

  describe('coupon', () => {
    const request = (changes: object = {}) => ({
      code: 'BIENVENUE-2027',
      label: 'offre de lancement',
      amount: 3_000,
      maxRedemptions: 1,
      expiresAt: new Date(Date.now() + 30 * DAY_MS).toISOString(),
      ...changes,
    });

    async function activeCoupon(changes: object = {}) {
      const second = await staff(ctx, 'ADMIN');
      const { body } = await post(admin, '/admin/coupons', request(changes)).expect(201);
      await post(second, `/admin/coupons/${body.id}/approve`).expect(200);
      return body.id as string;
    }
    const redeem = (account: RegisteredAccount, code = 'bienvenue 2027') =>
      post(account, '/me/coupons/redeem', { code });

    it('demande deux administrateurs avant d’être utilisable', async () => {
      const { body } = await post(admin, '/admin/coupons', request()).expect(201);
      expect(body.status).toBe('PENDING');
      expect((await redeem(referrer)).body.code).toBe('COUPON_UNKNOWN');
      const refused = await post(admin, `/admin/coupons/${body.id}/approve`).expect(409);
      expect(refused.body.code).toBe('COUPON_SAME_PERSON');
    });

    it('crédite un avoir, une fois par compte, dans la limite prévue', async () => {
      await activeCoupon();
      const { body } = await redeem(referrer).expect(200);
      expect(body).toMatchObject({ amount: 3_000, reason: 'offre de lancement' });
      expect(await balance(referrer)).toBe(3_000);
      expect((await redeem(referrer)).body.code).toBe('COUPON_ALREADY_USED');
      expect((await redeem(await registerAccount(ctx))).body.code).toBe('COUPON_EXHAUSTED');
      expect(await ledgerTotal(ctx)).toBe(0);
    });

    it('n’est jamais utilisé plus que prévu, même en même temps', async () => {
      await activeCoupon({ maxRedemptions: 2 });
      const accounts = [referrer, await registerAccount(ctx), await registerAccount(ctx)];
      const statuses = (await Promise.all(accounts.map((account) => redeem(account)))).map(
        ({ status }) => status,
      );
      expect(statuses.sort()).toEqual([200, 200, 409]);
    });

    it('réservé aux nouveaux, échu ou désactivé : refusé', async () => {
      owner = await verifiedOwner(ctx, admin);
      const renter = await readyRenter(ctx, admin);
      const id = await activeCoupon({ newUsersOnly: true, maxRedemptions: 5 });
      await completedBooking(renter);
      expect((await redeem(renter)).body.code).toBe('COUPON_NEW_USERS_ONLY');
      await post(admin, `/admin/coupons/${id}/disable`).expect(200);
      expect((await redeem(referrer)).body.code).toBe('COUPON_UNKNOWN');
    });
  });
});
