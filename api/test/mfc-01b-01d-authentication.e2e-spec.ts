import { bearer, registerAccount, RegisteredAccount } from './support/accounts';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

describe('MFC-01B Authentification et MFC-01D Sécurité du compte', () => {
  let ctx: TestContext;
  let account: RegisteredAccount;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    account = await registerAccount(ctx);
  });
  afterAll(() => ctx.app.close());

  const login = (identifier: string, password: string) =>
    ctx.http().post('/auth/login').send({ identifier, password });

  describe('connexion par mot de passe', () => {
    it('connecte avec le téléphone', async () => {
      const { body } = await login(account.phone, account.password).expect(200);
      expect(body.user.id).toBe(account.id);
      await ctx.http().get('/me').set(bearer(body.accessToken)).expect(200);
    });

    it("connecte avec l'e-mail, sans tenir compte de la casse", async () => {
      await login(account.email.toUpperCase(), account.password).expect(200);
    });

    it('refuse un mot de passe incorrect sans révéler lequel des deux est faux', async () => {
      const { body } = await login(account.phone, 'mauvais mot de passe').expect(401);
      expect(body.code).toBe('INVALID_CREDENTIALS');
    });

    it('renvoie la même erreur pour un identifiant inconnu', async () => {
      const { body } = await login('inconnu@exemple.com', 'peu importe 123').expect(401);
      expect(body.code).toBe('INVALID_CREDENTIALS');
    });

    it('verrouille temporairement le compte après 5 échecs successifs', async () => {
      for (let i = 0; i < 5; i++) await login(account.phone, 'mauvais mot de passe').expect(401);

      const { body } = await login(account.phone, account.password).expect(423);
      expect(body.code).toBe('ACCOUNT_LOCKED');
      expect(new Date(body.details.lockedUntil).getTime()).toBeGreaterThan(
        Date.now() + 14 * 60_000,
      );
      expect(
        ctx.messages.messagesTo(account.phone).some((m) => m.text.includes('verrouillé')),
      ).toBe(true);
    });

    it('remet le compteur à zéro après une connexion réussie', async () => {
      for (let i = 0; i < 4; i++) await login(account.phone, 'mauvais mot de passe').expect(401);
      await login(account.phone, account.password).expect(200);
      await login(account.phone, 'mauvais mot de passe').expect(401);
      await login(account.phone, account.password).expect(200);
    });

    it('journalise les connexions réussies et échouées', async () => {
      await login(account.phone, 'mauvais mot de passe').expect(401);
      await login(account.phone, account.password).expect(200);
      const rows = await ctx.dataSource.query(
        `SELECT type, result FROM security_events WHERE "userId" = $1`,
        [account.id],
      );
      expect(rows).toEqual(
        expect.arrayContaining([
          { type: 'LOGIN_FAILED', result: 'FAILURE' },
          { type: 'LOGIN_SUCCEEDED', result: 'SUCCESS' },
        ]),
      );
    });
  });

  describe('connexion par OTP', () => {
    it('connecte avec un code reçu par SMS', async () => {
      ctx.messages.clear();
      await ctx.http().post('/auth/login/otp/request').send({ phone: account.phone }).expect(202);
      const code = ctx.messages.lastCodeFor(account.phone);
      const { body } = await ctx
        .http()
        .post('/auth/login/otp/verify')
        .send({ phone: account.phone, code })
        .expect(200);
      expect(body.user.id).toBe(account.id);
    });

    it('répond de façon neutre pour un numéro sans compte', async () => {
      await ctx
        .http()
        .post('/auth/login/otp/request')
        .send({ phone: '+2290199999999' })
        .expect(202);
      expect(ctx.messages.messagesTo('+2290199999999')).toHaveLength(0);
    });
  });

  describe('sessions', () => {
    it('fait tourner le refresh token et révoque la session en cas de réutilisation', async () => {
      const first = await ctx
        .http()
        .post('/auth/refresh')
        .send({ refreshToken: account.refreshToken })
        .expect(200);
      expect(first.body.refreshToken).not.toBe(account.refreshToken);

      await ctx
        .http()
        .post('/auth/refresh')
        .send({ refreshToken: account.refreshToken })
        .expect(401);
      await ctx
        .http()
        .post('/auth/refresh')
        .send({ refreshToken: first.body.refreshToken })
        .expect(401);
    });

    it('invalide immédiatement le jeton après déconnexion', async () => {
      await ctx.http().post('/auth/logout').set(bearer(account.accessToken)).expect(204);
      const { body } = await ctx.http().get('/me').set(bearer(account.accessToken)).expect(401);
      expect(body.code).toBe('SESSION_EXPIRED');
    });

    it('déconnecte tous les appareils', async () => {
      const other = await login(account.phone, account.password).expect(200);
      await ctx.http().post('/auth/logout-all').set(bearer(account.accessToken)).expect(204);
      await ctx.http().get('/me').set(bearer(other.body.accessToken)).expect(401);
      await ctx.http().get('/me').set(bearer(account.accessToken)).expect(401);
    });

    it('exige une authentification sur les routes privées', async () => {
      const { body } = await ctx.http().get('/me').expect(401);
      expect(body.code).toBe('AUTH_REQUIRED');
    });
  });

  describe('mot de passe oublié', () => {
    const NEUTRAL =
      'Si un compte correspondant existe, des instructions de réinitialisation ont été envoyées.';

    it('affiche le même message que le compte existe ou non', async () => {
      const known = await ctx
        .http()
        .post('/auth/password/forgot')
        .send({ identifier: account.email })
        .expect(202);
      const unknown = await ctx
        .http()
        .post('/auth/password/forgot')
        .send({ identifier: 'personne@exemple.com' })
        .expect(202);
      expect(known.body).toEqual({ message: NEUTRAL });
      expect(unknown.body).toEqual(known.body);
    });

    it('permet de définir un nouveau mot de passe avec un OTP valide et révoque les sessions', async () => {
      await ctx
        .http()
        .post('/auth/password/forgot')
        .send({ identifier: account.phone })
        .expect(202);
      const code = ctx.messages.lastCodeFor(account.phone);
      await ctx
        .http()
        .post('/auth/password/reset')
        .send({ identifier: account.phone, code, newPassword: 'nouvelle phrase de passe' })
        .expect(204);

      await ctx.http().get('/me').set(bearer(account.accessToken)).expect(401);
      await login(account.phone, account.password).expect(401);
      await login(account.phone, 'nouvelle phrase de passe').expect(200);
    });

    it('refuse un code incorrect', async () => {
      await ctx
        .http()
        .post('/auth/password/forgot')
        .send({ identifier: account.phone })
        .expect(202);
      const { body } = await ctx.http().post('/auth/password/reset').send({
        identifier: account.phone,
        code: '000000',
        newPassword: 'nouvelle phrase de passe',
      });
      expect(['OTP_INVALID']).toContain(body.code);
    });
  });

  describe('modification du mot de passe', () => {
    it('modifie le mot de passe et notifie', async () => {
      ctx.messages.clear();
      await ctx
        .http()
        .post('/me/password')
        .set(bearer(account.accessToken))
        .send({ currentPassword: account.password, newPassword: 'une autre phrase solide' })
        .expect(204);
      await login(account.phone, 'une autre phrase solide').expect(200);
      expect(
        ctx.messages.messagesTo(account.email).some((m) => m.subject === 'Mot de passe modifié'),
      ).toBe(true);
    });

    it("refuse si l'ancien mot de passe est incorrect et journalise", async () => {
      const { body } = await ctx
        .http()
        .post('/me/password')
        .set(bearer(account.accessToken))
        .send({ currentPassword: 'faux mot de passe', newPassword: 'une autre phrase solide' })
        .expect(400);
      expect(body.code).toBe('CURRENT_PASSWORD_INVALID');
      const rows = await ctx.dataSource.query(
        `SELECT type FROM security_events WHERE "userId" = $1`,
        [account.id],
      );
      expect(rows.map((r: { type: string }) => r.type)).toContain('PASSWORD_CHANGE_FAILED');
    });

    it('refuse un nouveau mot de passe identique à l’actuel', async () => {
      const { body } = await ctx
        .http()
        .post('/me/password')
        .set(bearer(account.accessToken))
        .send({ currentPassword: account.password, newPassword: account.password })
        .expect(400);
      expect(body.code).toBe('PASSWORD_REUSED');
    });
  });
});
