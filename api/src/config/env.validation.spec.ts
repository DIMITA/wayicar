import { envValidationSchema } from './env.validation';

const base = {
  DATABASE_URL: 'postgresql://wayicar:wayicar@localhost:5433/wayicar',
  JWT_SECRET: 'x'.repeat(32),
  PRIVATE_STORAGE_KEY: Buffer.alloc(32).toString('base64'),
};

const validate = (env: Record<string, string>) =>
  envValidationSchema.validate(env, { abortEarly: false });

describe('envValidationSchema', () => {
  it('fournit Redis et les paiements simulés par défaut en développement', () => {
    const { error, value } = validate(base);
    expect(error).toBeUndefined();
    expect(value).toMatchObject({
      REDIS_URL: 'redis://localhost:6380',
      PAYMENTS_PROVIDER: 'fake',
    });
  });

  it('refuse les paiements simulés en production', () => {
    const { error } = validate({ ...base, NODE_ENV: 'production' });
    expect(error?.message).toContain('PAYMENTS_PROVIDER');
  });

  it('fournit un secret de webhook de développement pour le prestataire simulé', () => {
    const { value } = validate(base);
    expect((value as Record<string, string>).PAYMENTS_WEBHOOK_SECRET.length).toBeGreaterThanOrEqual(
      32,
    );
  });

  it('une valeur vide (copie de .env.example) prend la valeur de développement', () => {
    const { error, value } = validate({ ...base, PAYMENTS_WEBHOOK_SECRET: '' });
    expect(error).toBeUndefined();
    expect((value as Record<string, string>).PAYMENTS_WEBHOOK_SECRET.length).toBeGreaterThanOrEqual(
      32,
    );
  });

  it('refuse un secret de webhook trop court', () => {
    const { error } = validate({ ...base, PAYMENTS_WEBHOOK_SECRET: 'court' });
    expect(error?.message).toContain('PAYMENTS_WEBHOOK_SECRET');
  });

  it('exige les clés et le secret de webhook avec KKiaPay', () => {
    const { error } = validate({ ...base, PAYMENTS_PROVIDER: 'kkiapay' });
    for (const name of [
      'KKIAPAY_PUBLIC_KEY',
      'KKIAPAY_PRIVATE_KEY',
      'KKIAPAY_SECRET_KEY',
      'PAYMENTS_WEBHOOK_SECRET',
    ]) {
      expect(error?.message).toContain(name);
    }
  });

  it('KKiaPay reste en bac à sable sauf demande explicite', () => {
    const { error, value } = validate({
      ...base,
      PAYMENTS_PROVIDER: 'kkiapay',
      KKIAPAY_PUBLIC_KEY: 'pub',
      KKIAPAY_PRIVATE_KEY: 'priv',
      KKIAPAY_SECRET_KEY: 'sec',
      PAYMENTS_WEBHOOK_SECRET: 's'.repeat(32),
    });
    expect(error).toBeUndefined();
    expect((value as { KKIAPAY_SANDBOX: boolean }).KKIAPAY_SANDBOX).toBe(true);
  });

  it('refuse une URL Redis invalide', () => {
    expect(validate({ ...base, REDIS_URL: 'http://localhost' }).error).toBeDefined();
  });
});

describe('envValidationSchema en production', () => {
  it('exige un secret de webhook explicite', () => {
    const { error } = validate({ ...base, NODE_ENV: 'production' });
    expect(error?.message).toContain('PAYMENTS_WEBHOOK_SECRET');
  });

  it('n’applique pas en silence le transport console des OTP', () => {
    const { error } = validate({ ...base, NODE_ENV: 'production' });
    expect(error?.message).toContain('MESSAGE_SENDER');
  });

  it('refuse le push écrit dans les journaux', () => {
    const { error } = validate({ ...base, NODE_ENV: 'production' });
    expect(error?.message).toContain('PUSH_SENDER');
  });
});

describe('secret des accusés de réception des notifications', () => {
  it('reste facultatif et vide par défaut', () => {
    const { error, value } = validate({ ...base, NOTIFICATIONS_WEBHOOK_SECRET: '' });
    expect(error).toBeUndefined();
    expect((value as Record<string, string>).NOTIFICATIONS_WEBHOOK_SECRET).toBeUndefined();
  });

  it('refuse un secret trop court', () => {
    const { error } = validate({ ...base, NOTIFICATIONS_WEBHOOK_SECRET: 'court' });
    expect(error?.message).toContain('NOTIFICATIONS_WEBHOOK_SECRET');
  });
});

describe('push FCM (D-061)', () => {
  it('exige le compte de service Firebase', () => {
    const { error } = validate({ ...base, PUSH_SENDER: 'fcm' });
    expect(error?.message).toContain('FCM_SERVICE_ACCOUNT_FILE');
  });

  it('accepte FCM avec son compte de service', () => {
    const { error } = validate({
      ...base,
      PUSH_SENDER: 'fcm',
      FCM_SERVICE_ACCOUNT_FILE: '/etc/wayicar/firebase-service-account.json',
    });
    expect(error).toBeUndefined();
  });

  it('refuse un transport push inconnu', () => {
    const { error } = validate({ ...base, PUSH_SENDER: 'pigeon' });
    expect(error?.message).toContain('PUSH_SENDER');
  });
});
