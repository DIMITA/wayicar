import { registerAccount, uniquePhone } from './support/accounts';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

describe('MFC-01A Création de compte', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
  });
  afterAll(() => ctx.app.close());

  async function verifiedToken(phone: string): Promise<string> {
    await ctx.http().post('/auth/registration/start').send({ phone }).expect(202);
    const { body } = await ctx
      .http()
      .post('/auth/registration/verify')
      .send({ phone, code: ctx.messages.lastCodeFor(phone) })
      .expect(200);
    return body.registrationToken as string;
  }

  const completion = (registrationToken: string, overrides: Record<string, unknown> = {}) => ({
    registrationToken,
    email: 'awa@exemple.com',
    password: 'soleil levant sur Cotonou',
    firstName: 'Awa',
    lastName: 'Koné',
    acceptTerms: true,
    roles: ['DRIVER', 'OWNER'],
    ...overrides,
  });

  it('crée le compte quand toutes les informations obligatoires sont fournies', async () => {
    const phone = uniquePhone();
    const token = await verifiedToken(phone);

    const { body } = await ctx
      .http()
      .post('/auth/registration/complete')
      .send(completion(token))
      .expect(201);

    expect(body.accessToken).toEqual(expect.any(String));
    expect(body.refreshToken).toEqual(expect.any(String));
    expect(body.user).toMatchObject({
      phone,
      email: 'awa@exemple.com',
      emailVerified: false,
      roles: ['DRIVER', 'OWNER'],
      status: 'ACTIVE',
      kycStatus: 'NOT_STARTED',
    });
    // Priorité normale : la bienvenue part par e-mail, pas par SMS (D-058).
    expect(
      ctx.messages
        .messagesTo('awa@exemple.com')
        .some((m) => m.text.includes('Bienvenue') || m.text.includes('est créé')),
    ).toBe(true);
    expect(ctx.messages.lastCodeFor('awa@exemple.com')).toMatch(/^\d{6}$/);
  });

  it('normalise le numéro saisi avec des espaces', async () => {
    await ctx
      .http()
      .post('/auth/registration/start')
      .send({ phone: '+229 01 97 12 34 56' })
      .expect(202);
    expect(ctx.messages.lastCodeFor('+2290197123456')).toMatch(/^\d{6}$/);
  });

  it('refuse un numéro hors UEMOA', async () => {
    const { body } = await ctx
      .http()
      .post('/auth/registration/start')
      .send({ phone: '+33612345678' })
      .expect(400);
    expect(body.code).toBe('PHONE_INVALID');
  });

  it('refuse une nouvelle inscription avec un téléphone déjà existant', async () => {
    const account = await registerAccount(ctx);
    const { body } = await ctx
      .http()
      .post('/auth/registration/start')
      .send({ phone: account.phone })
      .expect(409);
    expect(body.code).toBe('PHONE_ALREADY_USED');
  });

  it('refuse un code OTP invalide', async () => {
    const phone = uniquePhone();
    await ctx.http().post('/auth/registration/start').send({ phone }).expect(202);
    const { body } = await ctx
      .http()
      .post('/auth/registration/verify')
      .send({ phone, code: ctx.messages.lastCodeFor(phone) === '000000' ? '111111' : '000000' })
      .expect(400);
    expect(body.code).toBe('OTP_INVALID');
  });

  it('limite les renvois de code à un par minute', async () => {
    const phone = uniquePhone();
    await ctx.http().post('/auth/registration/start').send({ phone }).expect(202);
    const { body } = await ctx.http().post('/auth/registration/start').send({ phone }).expect(429);
    expect(body.code).toBe('OTP_RATE_LIMITED');
  });

  it('refuse une adresse e-mail déjà enregistrée', async () => {
    await registerAccount(ctx, { email: 'pris@exemple.com' });
    const token = await verifiedToken(uniquePhone());
    const { body } = await ctx
      .http()
      .post('/auth/registration/complete')
      .send(completion(token, { email: 'PRIS@exemple.com' }))
      .expect(409);
    expect(body.code).toBe('EMAIL_ALREADY_USED');
  });

  it('refuse un mot de passe insuffisamment robuste en listant les critères', async () => {
    const token = await verifiedToken(uniquePhone());
    const { body } = await ctx
      .http()
      .post('/auth/registration/complete')
      .send(completion(token, { password: 'court' }))
      .expect(400);
    expect(body.code).toBe('PASSWORD_WEAK');
    expect(body.details.violations).toContain('MIN_LENGTH');
  });

  it('refuse la création si les CGU ne sont pas acceptées', async () => {
    const token = await verifiedToken(uniquePhone());
    const { body } = await ctx
      .http()
      .post('/auth/registration/complete')
      .send(completion(token, { acceptTerms: false }))
      .expect(400);
    expect(body.code).toBe('TERMS_NOT_ACCEPTED');
  });

  it("refuse un jeton d'inscription falsifié", async () => {
    const { body } = await ctx
      .http()
      .post('/auth/registration/complete')
      .send(completion('faux.jeton.signe'))
      .expect(401);
    expect(body.code).toBe('REGISTRATION_TOKEN_INVALID');
  });

  it("n'accorde jamais un rôle d'administration à l'inscription", async () => {
    const token = await verifiedToken(uniquePhone());
    await ctx
      .http()
      .post('/auth/registration/complete')
      .send(completion(token, { roles: ['ADMIN'] }))
      .expect(201)
      .expect(({ body }) => expect(body.user.roles).toEqual(['DRIVER']));
  });

  it('journalise l’inscription', async () => {
    const account = await registerAccount(ctx);
    const rows = await ctx.dataSource.query(
      `SELECT type FROM security_events WHERE "userId" = $1`,
      [account.id],
    );
    expect(rows.map((r: { type: string }) => r.type)).toContain('REGISTERED');
  });
});
