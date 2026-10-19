import { bearer, grantRole, registerAccount, RegisteredAccount } from './support/accounts';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

describe('MFC-01C Gestion du profil, MFC-01E Paramètres et suspension administrative', () => {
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

  const auth = () => bearer(account.accessToken);

  describe('profil', () => {
    it('enregistre des modifications valides et met à jour la complétude', async () => {
      const before = await ctx.http().get('/me').set(auth()).expect(200);
      const { body } = await ctx
        .http()
        .patch('/me')
        .set(auth())
        .send({ birthDate: '1990-04-12', address: 'Rue 12, Cadjèhoun', city: 'Cotonou' })
        .expect(200);
      expect(body).toMatchObject({ birthDate: '1990-04-12', city: 'Cotonou' });
      expect(body.profileCompleteness).toBeGreaterThan(before.body.profileCompleteness);
    });

    it('refuse un champ inconnu', async () => {
      await ctx
        .http()
        .patch('/me')
        .set(auth())
        .send({ roles: ['ADMIN'] })
        .expect(400);
    });

    it('normalise le téléphone secondaire', async () => {
      const { body } = await ctx
        .http()
        .patch('/me')
        .set(auth())
        .send({ secondaryPhone: '+221 77 123 45 67' })
        .expect(200);
      expect(body.secondaryPhone).toBe('+221771234567');
    });

    it('permet à un conducteur de devenir propriétaire sans créer de compte', async () => {
      const { body } = await ctx
        .http()
        .post('/me/roles')
        .set(auth())
        .send({ role: 'OWNER' })
        .expect(200);
      expect(body.roles).toEqual(['DRIVER', 'OWNER']);
    });

    it("refuse de s'attribuer le rôle administrateur", async () => {
      await ctx.http().post('/me/roles').set(auth()).send({ role: 'ADMIN' }).expect(400);
    });
  });

  describe('e-mail', () => {
    it("vérifie l'e-mail d'inscription avec le code reçu", async () => {
      const code = ctx.messages.lastCodeFor(account.email);
      const { body } = await ctx
        .http()
        .post('/me/email/verification/confirm')
        .set(auth())
        .send({ code })
        .expect(200);
      expect(body.emailVerified).toBe(true);
    });

    it("n'utilise la nouvelle adresse qu'après vérification et prévient l'ancienne", async () => {
      await ctx
        .http()
        .put('/me/email')
        .set(auth())
        .send({ email: 'nouvelle@exemple.com' })
        .expect(202);
      const pending = await ctx.http().get('/me').set(auth()).expect(200);
      expect(pending.body.email).toBe(account.email);
      expect(pending.body.pendingEmail).toBe('nouvelle@exemple.com');

      const code = ctx.messages.lastCodeFor('nouvelle@exemple.com');
      const { body } = await ctx
        .http()
        .post('/me/email/verification/confirm')
        .set(auth())
        .send({ code })
        .expect(200);
      expect(body).toMatchObject({
        email: 'nouvelle@exemple.com',
        emailVerified: true,
        pendingEmail: null,
      });
      expect(
        ctx.messages.messagesTo(account.email).some((m) => m.subject === 'Adresse e-mail modifiée'),
      ).toBe(true);
    });

    it('refuse une adresse déjà utilisée par un autre compte', async () => {
      const other = await registerAccount(ctx);
      const { body } = await ctx
        .http()
        .put('/me/email')
        .set(auth())
        .send({ email: other.email })
        .expect(409);
      expect(body.code).toBe('EMAIL_ALREADY_USED');
    });

    it('refuse un e-mail invalide', async () => {
      await ctx.http().put('/me/email').set(auth()).send({ email: 'pas-un-email' }).expect(400);
    });
  });

  describe('photo', () => {
    it('accepte une image PNG', async () => {
      const { body } = await ctx
        .http()
        .post('/me/photo')
        .set(auth())
        .attach('file', PNG, 'photo.png')
        .expect(201);
      expect(body.photoUrl).toMatch(/\/files\/profile-photos\/.+\.png$/);
    });

    it('refuse un fichier dont le contenu n’est pas une image', async () => {
      const { body } = await ctx
        .http()
        .post('/me/photo')
        .set(auth())
        .attach('file', Buffer.from('<?php system($_GET[1]); ?>'), 'photo.jpg')
        .expect(415);
      expect(body.code).toBe('FILE_TYPE_UNSUPPORTED');
    });

    it('refuse une image trop volumineuse', async () => {
      const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
      const { body } = await ctx
        .http()
        .post('/me/photo')
        .set(auth())
        .attach('file', big, 'big.png')
        .expect(413);
      expect(body.code).toBe('FILE_TOO_LARGE');
    });
  });

  describe('paramètres', () => {
    it('renvoie les préférences par défaut avec les notifications de sécurité obligatoires', async () => {
      const { body } = await ctx.http().get('/me/settings').set(auth()).expect(200);
      expect(body).toMatchObject({
        language: 'fr',
        securityNotificationsMandatory: true,
        gpsAllowed: false,
      });
    });

    it('modifie la langue immédiatement', async () => {
      await ctx.http().patch('/me/settings').set(auth()).send({ language: 'en' }).expect(200);
      const me = await ctx.http().get('/me').set(auth()).expect(200);
      expect(me.body.language).toBe('en');
    });

    it('réinitialise les paramètres', async () => {
      await ctx
        .http()
        .patch('/me/settings')
        .set(auth())
        .send({
          notificationChannels: { push: false, sms: false, whatsapp: false, email: true },
          gpsAllowed: true,
        })
        .expect(200);
      const { body } = await ctx.http().post('/me/settings/reset').set(auth()).expect(200);
      expect(body.notificationChannels).toEqual({
        push: true,
        sms: true,
        whatsapp: true,
        email: true,
      });
      expect(body.gpsAllowed).toBe(false);
    });

    it("affiche l'historique de sécurité avec une IP masquée", async () => {
      const { body } = await ctx.http().get('/me/security-events').set(auth()).expect(200);
      expect(body[0]).toEqual(expect.objectContaining({ type: 'REGISTERED' }));
      for (const event of body) expect(event.ipMasked ?? '*').toContain('*');
    });
  });

  describe('désactivation', () => {
    it('désactive le compte, révoque les sessions et empêche la connexion', async () => {
      await ctx
        .http()
        .post('/me/deactivate')
        .set(auth())
        .send({ password: account.password })
        .expect(204);
      await ctx.http().get('/me').set(auth()).expect(401);
      const { body } = await ctx
        .http()
        .post('/auth/login')
        .send({ identifier: account.phone, password: account.password })
        .expect(403);
      expect(body.code).toBe('ACCOUNT_DEACTIVATED');
    });

    it('exige le mot de passe', async () => {
      await ctx.http().post('/me/deactivate').set(auth()).send({ password: 'mauvais' }).expect(400);
    });
  });

  describe('suspension administrative', () => {
    it('refuse la suspension à un non-administrateur', async () => {
      const other = await registerAccount(ctx);
      await ctx
        .http()
        .post(`/admin/users/${other.id}/suspend`)
        .set(auth())
        .send({ reason: 'Fraude présumée' })
        .expect(403);
    });

    it('suspend un compte avec un motif, révoque ses sessions et le journalise', async () => {
      const admin = await registerAccount(ctx);
      await grantRole(ctx.dataSource, admin.id, 'ADMIN');

      await ctx
        .http()
        .post(`/admin/users/${account.id}/suspend`)
        .set(bearer(admin.accessToken))
        .send({ reason: 'Fraude présumée sur une réservation' })
        .expect(200)
        .expect(({ body }) => expect(body.status).toBe('SUSPENDED'));

      await ctx.http().get('/me').set(auth()).expect(401);
      const { body } = await ctx
        .http()
        .post('/auth/login')
        .send({ identifier: account.phone, password: account.password })
        .expect(403);
      expect(body.code).toBe('ACCOUNT_SUSPENDED');

      const rows = await ctx.dataSource.query(
        `SELECT "actorId", metadata FROM security_events WHERE "userId" = $1 AND type = 'ACCOUNT_SUSPENDED'`,
        [account.id],
      );
      expect(rows[0].actorId).toBe(admin.id);
      expect(rows[0].metadata.reason).toBe('Fraude présumée sur une réservation');
    });

    it('exige un motif', async () => {
      const admin = await registerAccount(ctx);
      await grantRole(ctx.dataSource, admin.id, 'ADMIN');
      await ctx
        .http()
        .post(`/admin/users/${account.id}/suspend`)
        .set(bearer(admin.accessToken))
        .send({})
        .expect(400);
    });

    it('réactive un compte suspendu', async () => {
      const admin = await registerAccount(ctx);
      await grantRole(ctx.dataSource, admin.id, 'ADMIN');
      await ctx
        .http()
        .post(`/admin/users/${account.id}/suspend`)
        .set(bearer(admin.accessToken))
        .send({ reason: 'Vérification en cours' })
        .expect(200);
      await ctx
        .http()
        .post(`/admin/users/${account.id}/reactivate`)
        .set(bearer(admin.accessToken))
        .send({ reason: 'Vérification terminée' })
        .expect(200);
      await ctx
        .http()
        .post('/auth/login')
        .send({ identifier: account.phone, password: account.password })
        .expect(200);
    });
  });
});
