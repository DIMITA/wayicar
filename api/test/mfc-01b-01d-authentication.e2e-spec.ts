import { PasswordService } from '../src/modules/auth/password.service';
import { bearer, registerAccount, RegisteredAccount, uniquePhone } from './support/accounts';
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
    ctx.clock.reset();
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

    it('expire le code selon l’horloge du service (Clock), pas l’horloge système', async () => {
      ctx.messages.clear();
      await ctx.http().post('/auth/login/otp/request').send({ phone: account.phone }).expect(202);
      const code = ctx.messages.lastCodeFor(account.phone);
      ctx.clock.advance(11 * 60_000);
      const { body } = await ctx
        .http()
        .post('/auth/login/otp/verify')
        .send({ phone: account.phone, code })
        .expect(400);
      expect(body.code).toBe('OTP_EXPIRED');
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

  describe('requêtes simultanées', () => {
    const requestLoginOtp = async () => {
      ctx.messages.clear();
      await ctx.http().post('/auth/login/otp/request').send({ phone: account.phone }).expect(202);
      return ctx.messages.lastCodeFor(account.phone);
    };
    const verifyLoginOtp = (code: string) =>
      ctx.http().post('/auth/login/otp/verify').send({ phone: account.phone, code });
    const parallel = <T>(count: number, run: () => Promise<T>) =>
      Promise.all(Array.from({ length: count }, run));

    it("n'accepte un code OTP valide qu'une seule fois", async () => {
      const code = await requestLoginOtp();
      const responses = await parallel(5, () => verifyLoginOtp(code));
      expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
    });

    it('plafonne les tentatives OTP à 5 même en parallèle', async () => {
      const code = await requestLoginOtp();
      const wrong = code === '000000' ? '111111' : '000000';
      await parallel(10, () => verifyLoginOtp(wrong));

      const { body } = await verifyLoginOtp(code).expect(400);
      expect(body.code).toBe('OTP_TOO_MANY_ATTEMPTS');
      const [row] = await ctx.dataSource.query(
        `SELECT attempts, status FROM otp_codes WHERE destination = $1 AND purpose = 'LOGIN'`,
        [account.phone],
      );
      expect(row).toEqual({ attempts: 5, status: 'INVALIDATED' });
    });

    it('compte chaque échec de connexion et verrouille au 5e', async () => {
      ctx.messages.clear();
      await parallel(5, () => login(account.phone, 'mauvais mot de passe'));

      const { body } = await login(account.phone, account.password).expect(423);
      expect(body.code).toBe('ACCOUNT_LOCKED');
      const lockNotices = ctx.messages
        .messagesTo(account.phone)
        .filter((m) => m.text.includes('verrouillé'));
      expect(lockNotices).toHaveLength(1);
    });

    it("n'accepte qu'une rotation par refresh token et traite les autres comme une réutilisation", async () => {
      const responses = await parallel(3, () =>
        ctx.http().post('/auth/refresh').send({ refreshToken: account.refreshToken }),
      );
      const succeeded = responses.filter((r) => r.status === 200);
      expect(succeeded).toHaveLength(1);

      await ctx
        .http()
        .post('/auth/refresh')
        .send({ refreshToken: succeeded[0].body.refreshToken })
        .expect(401);
      const rows = await ctx.dataSource.query(
        `SELECT 1 FROM security_events WHERE "userId" = $1 AND type = 'REFRESH_TOKEN_REUSED'`,
        [account.id],
      );
      expect(rows.length).toBeGreaterThan(0);
    });

    it("n'envoie qu'un code quand plusieurs demandes arrivent en même temps", async () => {
      const phone = uniquePhone();
      const responses = await parallel(5, () =>
        ctx.http().post('/auth/registration/start').send({ phone }),
      );
      expect(responses.map((r) => r.status).sort()).toEqual([202, 429, 429, 429, 429]);
      expect(ctx.messages.messagesTo(phone)).toHaveLength(1);
    });
  });

  describe("plafond d'envoi des codes", () => {
    it('indique le temps à attendre avant un nouveau code (details.retryAfterSeconds)', async () => {
      const phone = uniquePhone();
      await ctx.http().post('/auth/registration/start').send({ phone }).expect(202);
      const { body } = await ctx
        .http()
        .post('/auth/registration/start')
        .send({ phone })
        .expect(429);
      expect(body.code).toBe('OTP_RATE_LIMITED');
      expect(body.details.retryAfterSeconds).toBeGreaterThan(0);
      expect(body.details.retryAfterSeconds).toBeLessThanOrEqual(60);

      ctx.clock.advance(61_000);
      await ctx.http().post('/auth/registration/start').send({ phone }).expect(202);
    });

    it('ne laisse pas les codes de connexion épuiser le quota de réinitialisation', async () => {
      await ctx.dataSource.query(
        `INSERT INTO otp_codes (destination, purpose, channel, "codeHash", salt, "issuedAt", "expiresAt", attempts, "maxAttempts", status)
         SELECT $1, 'LOGIN', 'SMS', repeat('0', 64), repeat('0', 32), now() - interval '10 minutes', now(), 0, 5, 'INVALIDATED'
         FROM generate_series(1, 5)`,
        [account.phone],
      );
      ctx.messages.clear();
      await ctx
        .http()
        .post('/auth/password/forgot')
        .send({ identifier: account.phone })
        .expect(202);
      expect(ctx.messages.lastCodeFor(account.phone)).toMatch(/^\d{6}$/);
    });
  });

  describe("pas de fuite d'information avant authentification", () => {
    const setStatus = (status: string) =>
      ctx.dataSource.query(`UPDATE users SET status = $2 WHERE id = $1`, [account.id, status]);

    it.each([
      ['SUSPENDED', 'ACCOUNT_SUSPENDED'],
      ['DEACTIVATED', 'ACCOUNT_DEACTIVATED'],
    ])("n'indique le statut %s qu'avec le bon mot de passe", async (status, code) => {
      await setStatus(status);
      const wrong = await login(account.phone, 'mauvais mot de passe').expect(401);
      expect(wrong.body.code).toBe('INVALID_CREDENTIALS');
      const right = await login(account.phone, account.password).expect(403);
      expect(right.body.code).toBe(code);
    });

    it("n'indique la suspension qu'avec un code OTP valide", async () => {
      await ctx.http().post('/auth/login/otp/request').send({ phone: account.phone }).expect(202);
      const code = ctx.messages.lastCodeFor(account.phone);
      await setStatus('SUSPENDED');
      const wrong = code === '000000' ? '111111' : '000000';

      const refused = await ctx
        .http()
        .post('/auth/login/otp/verify')
        .send({ phone: account.phone, code: wrong })
        .expect(400);
      expect(refused.body.code).toBe('OTP_INVALID');
      const suspended = await ctx
        .http()
        .post('/auth/login/otp/verify')
        .send({ phone: account.phone, code })
        .expect(403);
      expect(suspended.body.code).toBe('ACCOUNT_SUSPENDED');
    });

    it('calcule une empreinte même pour un identifiant inconnu, pour un temps de réponse comparable', async () => {
      const verify = jest.spyOn(ctx.app.get(PasswordService), 'verify');
      try {
        await login('inconnu@exemple.com', 'peu importe 123').expect(401);
        expect(verify).toHaveBeenCalledTimes(1);
      } finally {
        verify.mockRestore();
      }
    });

    it("n'utilise pas X-Forwarded-For sans proxy de confiance configuré", async () => {
      await login(account.phone, account.password)
        .set('X-Forwarded-For', '203.0.113.9')
        .expect(200);
      const rows: { ip: string }[] = await ctx.dataSource.query(
        `SELECT ip FROM security_events WHERE "userId" = $1 AND type = 'LOGIN_SUCCEEDED'`,
        [account.id],
      );
      expect(rows.map((r) => r.ip)).not.toContain('203.0.113.9');
    });
  });

  describe('réinitialisation par e-mail', () => {
    it("n'envoie rien à une adresse e-mail non vérifiée", async () => {
      ctx.messages.clear();
      const { body } = await ctx
        .http()
        .post('/auth/password/forgot')
        .send({ identifier: account.email })
        .expect(202);
      expect(body.message).toContain('Si un compte correspondant existe');
      expect(ctx.messages.messagesTo(account.email)).toHaveLength(0);
    });

    it('envoie le code à une adresse e-mail vérifiée', async () => {
      await ctx
        .http()
        .post('/me/email/verification/confirm')
        .set(bearer(account.accessToken))
        .send({ code: ctx.messages.lastCodeFor(account.email) })
        .expect(200);
      ctx.messages.clear();
      await ctx
        .http()
        .post('/auth/password/forgot')
        .send({ identifier: account.email })
        .expect(202);
      await ctx
        .http()
        .post('/auth/password/reset')
        .send({
          identifier: account.email,
          code: ctx.messages.lastCodeFor(account.email),
          newPassword: 'nouvelle phrase de passe',
        })
        .expect(204);
    });

    it('vérifie la robustesse du nouveau mot de passe avant de consommer le code', async () => {
      await ctx
        .http()
        .post('/auth/password/forgot')
        .send({ identifier: account.phone })
        .expect(202);
      const code = ctx.messages.lastCodeFor(account.phone);
      const weak = await ctx
        .http()
        .post('/auth/password/reset')
        .send({ identifier: account.phone, code, newPassword: 'password123' })
        .expect(400);
      expect(weak.body.code).toBe('PASSWORD_WEAK');
      await ctx
        .http()
        .post('/auth/password/reset')
        .send({ identifier: account.phone, code, newPassword: 'nouvelle phrase de passe' })
        .expect(204);
    });
  });

  describe('modification du mot de passe et autres appareils', () => {
    it('déconnecte les autres appareils et conserve la session courante', async () => {
      const other = await login(account.phone, account.password).expect(200);
      await ctx
        .http()
        .post('/me/password')
        .set(bearer(account.accessToken))
        .send({ currentPassword: account.password, newPassword: 'une autre phrase solide' })
        .expect(204);

      await ctx.http().get('/me').set(bearer(other.body.accessToken)).expect(401);
      await ctx.http().get('/me').set(bearer(account.accessToken)).expect(200);
      const rows = await ctx.dataSource.query(
        `SELECT "revocationReason" FROM sessions WHERE "userId" = $1 AND "revokedAt" IS NOT NULL`,
        [account.id],
      );
      expect(rows).toEqual([{ revocationReason: 'PASSWORD_CHANGED' }]);
    });

    it("aboutit même si l'envoi de la notification échoue", async () => {
      ctx.messages.failing = true;
      await ctx
        .http()
        .post('/me/password')
        .set(bearer(account.accessToken))
        .send({ currentPassword: account.password, newPassword: 'une autre phrase solide' })
        .expect(204);
      ctx.messages.failing = false;
      await login(account.phone, 'une autre phrase solide').expect(200);
    });
  });
});
