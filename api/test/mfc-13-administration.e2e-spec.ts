import { ConfigService } from '@nestjs/config';
import { PeriodicTasks } from '../src/common/jobs/periodic-tasks';
import { fromBase32, totp } from '../src/common/crypto/totp';
import { AuditTrail } from '../src/modules/administration/audit-trail';
import { registerAccount, RegisteredAccount } from './support/accounts';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser } from './support/vehicles';

const REASON = 'Renfort pour la saison';

describe('MFC-13 Administration', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await ctx.app.get(AuditTrail).flush();
    await resetDatabase(ctx.dataSource);
    admin = await staff(ctx, 'ADMIN');
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => ctx.app.close());

  const get = (path: string, actor = admin) => ctx.http().get(path).set(asUser(actor));
  const post = (path: string, body: object = {}, actor = admin) =>
    ctx.http().post(path).set(asUser(actor)).send(body);
  const remove = (path: string, body: object = {}, actor = admin) =>
    ctx.http().delete(path).set(asUser(actor)).send(body);
  const rolesOf = async (id: string) => {
    const [row] = await ctx.dataSource.query<{ roles: string[] }[]>(
      `SELECT roles::text[] AS roles FROM users WHERE id = $1`,
      [id],
    );
    return row.roles;
  };
  const login = (account: RegisteredAccount, mfaCode?: string) =>
    ctx
      .http()
      .post('/auth/login')
      .send({ identifier: account.email, password: account.password, mfaCode });
  const codeAt = (secret: string, offset = 0) =>
    totp(fromBase32(secret), Math.floor(Date.now() / 30_000) + offset);
  /** Le code du pas précédent n'est plus accepté si le pas change pendant la requête. */
  const awayFromStepEnd = () => {
    const left = 30_000 - (Date.now() % 30_000);
    return new Promise((resolve) => setTimeout(resolve, left < 8_000 ? left : 0));
  };
  const enrol = async (account: RegisteredAccount) => {
    await awayFromStepEnd();
    const { body: started } = await post('/me/mfa', {}, account).expect(201);
    const { body } = await post(
      '/me/mfa/confirm',
      { code: codeAt(started.secret, -1) },
      account,
    ).expect(200);
    return { secret: started.secret as string, recoveryCodes: body.recoveryCodes as string[] };
  };

  describe('13A équipe et double validation', () => {
    it('nomme un membre : seul administrateur, puis accord d’un second', async () => {
      const second = await registerAccount(ctx);
      const third = await registerAccount(ctx);
      const first = await post('/admin/staff', {
        userId: second.id,
        role: 'ADMIN',
        reason: REASON,
      });
      expect(first.body.status).toBe('APPROVED');
      expect(await rolesOf(second.id)).toContain('ADMIN');
      await get('/me', second).expect(401);

      await get('/admin/approvals').expect(200);
      const { body: asked } = await post('/admin/staff', {
        userId: third.id,
        role: 'SUPPORT',
        reason: REASON,
      }).expect(201);
      expect(asked.status).toBe('PENDING');
      expect(await rolesOf(third.id)).not.toContain('SUPPORT');
      await post(`/admin/approvals/${asked.id}/approve`).expect(403);

      const { body: session } = await login(second).expect(200);
      const approver = { ...second, accessToken: session.accessToken as string };
      await post(`/admin/approvals/${asked.id}/approve`, {}, approver).expect(200);
      expect(await rolesOf(third.id)).toContain('SUPPORT');
      await post(`/admin/approvals/${asked.id}/approve`, {}, approver).expect(409);
    });

    it('suspendre l’autre administrateur ne lève pas la double validation', async () => {
      const other = await staff(ctx, 'ADMIN');
      const person = await registerAccount(ctx);
      await post(`/admin/users/${other.id}/suspend`, { reason: 'Départ de l’équipe' }).expect(200);
      const { body } = await post('/admin/staff', {
        userId: person.id,
        role: 'ADMIN',
        reason: REASON,
      });
      expect(body.status).toBe('PENDING');
    });

    it('retire le support aussitôt, jamais son propre rôle, et ferme les routes au support', async () => {
      const support = await staff(ctx, 'SUPPORT');
      await get('/admin/staff', support).expect(403);
      await get('/admin/audit', support).expect(403);
      await remove(`/admin/staff/${admin.id}/roles/ADMIN`, { reason: REASON }).expect(403);
      await remove(`/admin/staff/${support.id}/roles/SUPPORT`, { reason: REASON }).expect(200);
      expect(await rolesOf(support.id)).not.toContain('SUPPORT');
      await get('/me', support).expect(401);
    });

    it('retire les droits d’un compte inactif, sauf au dernier administrateur', async () => {
      const support = await staff(ctx, 'SUPPORT');
      await ctx.dataSource.query(`UPDATE sessions SET "lastUsedAt" = now() - interval '200 days'`);
      await ctx.app.get(PeriodicTasks).runAll();
      expect(await rolesOf(support.id)).not.toContain('SUPPORT');
      expect(await rolesOf(admin.id)).toContain('ADMIN');
    });
  });

  describe('13A double authentification', () => {
    it('demande le code, refuse un code déjà utilisé, accepte un code de secours une fois', async () => {
      const { secret, recoveryCodes } = await enrol(admin);
      expect(recoveryCodes).toHaveLength(8);
      const { body: missing } = await login(admin).expect(401);
      expect(missing.code).toBe('MFA_REQUIRED');
      const code = codeAt(secret);
      await login(admin, code).expect(200);
      await login(admin, code).expect(401);
      await login(admin, recoveryCodes[0]).expect(200);
      await login(admin, recoveryCodes[0]).expect(401);
      const { body } = await get('/me/mfa').expect(200);
      expect(body).toMatchObject({ enabled: true, recoveryCodesLeft: 7 });
    });

    it('verrouille le compte après trop de codes faux', async () => {
      await enrol(admin);
      for (let i = 0; i < 5; i += 1) await login(admin, '000000').expect(401);
      await login(admin, '000000').expect(423);
    });

    it('sans second facteur, un administrateur n’a aucun droit d’équipe', async () => {
      const config = ctx.app.get(ConfigService);
      const original: (key: string, fallback?: unknown) => unknown = config.get.bind(config);
      const read = (key: string, fallback?: unknown) =>
        key === 'STAFF_MFA_REQUIRED' ? true : original(key, fallback);
      jest.spyOn(config, 'get').mockImplementation(read);
      const { body } = await get('/admin/users').expect(403);
      expect(body.code).toBe('MFA_SETUP_REQUIRED');
      await get('/me').expect(200);
      await enrol(admin);
      await get('/admin/users').expect(200);
    });

    it('réserve la double authentification à l’équipe et la remet à zéro', async () => {
      const driver = await registerAccount(ctx);
      await post('/me/mfa', {}, driver).expect(403);
      const support = await staff(ctx, 'SUPPORT');
      await enrol(support);
      await post(`/admin/staff/${support.id}/mfa/reset`, { reason: 'Téléphone perdu' }).expect(204);
      await get('/me', support).expect(401);
      await login(support).expect(200);
    });
  });

  describe('13C et 13D', () => {
    it('cherche un utilisateur et ouvre sa fiche', async () => {
      const driver = await registerAccount(ctx, { email: 'fatou_a@exemple.com' });
      await registerAccount(ctx, { email: 'fatouxa@exemple.com' });
      const { body } = await get('/admin/users?q=fatou_a').expect(200);
      expect(body.items.map((user: { id: string }) => user.id)).toEqual([driver.id]);
      expect(JSON.stringify(body)).not.toContain('passwordHash');
      const { body: detail } = await get(`/admin/users/${driver.id}`).expect(200);
      expect(detail.activity).toMatchObject({ vehicles: 0, bookingsAsRenter: 0, walletBalance: 0 });
      const { body: found } = await get('/admin/search?q=fatou').expect(200);
      expect(found.users).toHaveLength(2);
    });

    it('calcule tous les tableaux de bord ; le support ne voit que le sien', async () => {
      const support = await staff(ctx, 'SUPPORT');
      for (const view of ['DIRECTION', 'SUPPORT', 'FINANCE', 'COMPLIANCE', 'TECHNICAL']) {
        const { body } = await get(`/admin/dashboards/${view}`).expect(200);
        expect(body.indicators.length).toBeGreaterThan(2);
      }
      await get('/admin/dashboards/support', support).expect(200);
      await get('/admin/dashboards/FINANCE', support).expect(403);
    });

    it('ouvre une alerte au-dessus du seuil, une seule fois, puis la résout', async () => {
      const rule = { threshold: 0, severity: 'WARNING', enabled: true };
      await ctx
        .http()
        .put('/admin/alerts/rules/loginFailures1h')
        .set(asUser(admin))
        .send(rule)
        .expect(200);
      await login({ ...admin, password: 'mauvais mot de passe' }).expect(401);
      const tasks = ctx.app.get(PeriodicTasks);
      await tasks.runAll();
      await tasks.runAll();
      const { body } = await get('/admin/alerts').expect(200);
      expect(body.items).toEqual([
        expect.objectContaining({ metric: 'loginFailures1h', status: 'OPEN', value: 1 }),
      ]);
      await ctx.dataSource.query(`DELETE FROM security_events WHERE type = 'LOGIN_FAILED'`);
      await tasks.runAll();
      const { body: after } = await get('/admin/alerts').expect(200);
      expect(after.items[0].status).toBe('RESOLVED');
    });

    it('suit un incident jusqu’à sa conclusion', async () => {
      const { body } = await post('/admin/alerts', {
        title: 'Panne du prestataire SMS',
        severity: 'CRITICAL',
      }).expect(201);
      await post(`/admin/alerts/${body.id}/close`, { conclusion: 'ok' }).expect(400);
      await post(`/admin/alerts/${body.id}/close`, { conclusion: 'Service rétabli' }).expect(200);
      await post(`/admin/alerts/${body.id}/assign`).expect(409);
    });
  });

  describe('13E audit et preuves', () => {
    it('journalise actions, lectures sensibles et refus, sans secret', async () => {
      const driver = await registerAccount(ctx);
      await get(`/admin/users/${driver.id}`).expect(200);
      await post(`/admin/users/${driver.id}/suspend`, { reason: 'Fraude signalée' }).expect(200);
      await get('/admin/settings', driver).expect(401);
      const support = await staff(ctx, 'SUPPORT');
      await get('/admin/audit', support).expect(403);
      await ctx.app.get(AuditTrail).flush();

      const { body } = await get(`/admin/audit?objectId=${driver.id}`).expect(200);
      expect(body.items.map((event: { action: string }) => event.action)).toEqual([
        'POST /admin/users/:id/suspend',
        'GET /admin/users/:id',
      ]);
      expect(body.items[0]).toMatchObject({
        actorId: admin.id,
        reason: 'Fraude signalée',
        statusCode: 200,
      });
      const { body: refused } = await get('/admin/audit?refused=true').expect(200);
      expect(refused.items[0]).toMatchObject({ actorId: support.id, statusCode: 403 });
      const { body: life } = await get(`/admin/audit/objects/${driver.id}`).expect(200);
      expect(life.map((event: { action: string }) => event.action)).toContain('ACCOUNT_SUSPENDED');
      await get('/admin/audit/export').expect(400);
      const { text } = await get('/admin/audit/export?reason=Controle%20annuel').expect(200);
      expect(text).toContain('Fraude signalée');
    });

    it('garde une chaîne intacte et voit une ligne modifiée', async () => {
      await Promise.all([1, 2, 3].map(() => get('/admin/users').expect(200)));
      const { body: intact } = await get('/admin/audit/integrity').expect(200);
      expect(intact).toMatchObject({ intact: true, brokenAt: null });
      expect(intact.checked).toBeGreaterThanOrEqual(3);
      const change = `UPDATE audit_events SET action = 'GET /rien' WHERE id = (SELECT MIN(id) FROM audit_events)`;
      await expect(ctx.dataSource.query(change)).rejects.toThrow('ajout seul');
      await ctx.dataSource.transaction(async (manager) => {
        await manager.query(`SET LOCAL session_replication_role = replica`);
        await manager.query(change);
      });
      const { body: broken } = await get('/admin/audit/integrity').expect(200);
      expect(broken.intact).toBe(false);
    });

    it('un gel de preuves bloque la suppression du compte jusqu’à l’accord d’un second', async () => {
      const second = await staff(ctx, 'ADMIN');
      const driver = await registerAccount(ctx);
      const hold = { objectType: 'USER', objectId: driver.id, reason: 'Demande de la police' };
      const { body } = await post('/admin/evidence-holds', hold).expect(201);
      await post('/admin/evidence-holds', hold).expect(409);
      const { body: refusal } = await remove('/me', { password: driver.password }, driver).expect(
        409,
      );
      expect(refusal.code).toBe('EVIDENCE_HOLD');
      const { body: asked } = await post(`/admin/evidence-holds/${body.id}/lift`, {
        reason: 'Enquête terminée',
      }).expect(200);
      expect(asked.status).toBe('PENDING');
      await post(`/admin/approvals/${asked.id}/approve`, {}, second).expect(200);
      await remove('/me', { password: driver.password }, driver).expect(204);
    });
  });

  describe('12M données personnelles', () => {
    it('remet une copie des données, sans secret, contre le mot de passe', async () => {
      const driver = await registerAccount(ctx);
      await post('/me/data-export', { password: 'faux' }, driver).expect(400);
      const { body } = await post('/me/data-export', { password: driver.password }, driver).expect(
        200,
      );
      expect(body.profile.email).toBe(driver.email);
      expect(body.preferences).toHaveLength(1);
      expect(JSON.stringify(body)).not.toMatch(/passwordHash|refreshToken|storageKey/);
    });

    it('rend le compte anonyme et libère le téléphone', async () => {
      const driver = await registerAccount(ctx);
      await remove('/me', { password: driver.password }, driver).expect(204);
      await get('/me', driver).expect(401);
      const [row] = await ctx.dataSource.query<Record<string, unknown>[]>(
        `SELECT "firstName", email, phone, status FROM users WHERE id = $1`,
        [driver.id],
      );
      expect(row).toMatchObject({ firstName: 'Compte', status: 'DELETED' });
      expect(JSON.stringify(row)).not.toContain(driver.phone);
      // Délai anti-renvoi du code SMS : le même numéro s'inscrit deux fois dans la minute.
      await ctx.dataSource.query(`UPDATE otp_codes SET "issuedAt" = now() - interval '2 hours'`);
      await registerAccount(ctx, { phone: driver.phone, email: driver.email });
    });

    it('refuse tant qu’il reste de l’argent, ou pour un membre de l’équipe', async () => {
      await remove('/me', { password: admin.password }).expect(403);
      const driver = await registerAccount(ctx);
      const [posting] = await ctx.dataSource.query<{ id: string }[]>(
        `INSERT INTO ledger_postings (key, type, "sourceId") VALUES ('t', 'WALLET_TOP_UP', $1) RETURNING id`,
        [driver.id],
      );
      await ctx.dataSource.query(
        `INSERT INTO ledger_entries ("postingId", account, "partyId", movement, amount)
         VALUES ($1, 'USER_WALLET', $2, 'WALLET_TOP_UP', -500),
                ($1, 'PSP_CLEARING', NULL, 'WALLET_TOP_UP', 500)`,
        [posting.id, driver.id],
      );
      const { body } = await remove('/me', { password: driver.password }, driver).expect(409);
      expect(body.code).toBe('BALANCE_NOT_EMPTY');
    });
  });
});
