import Joi from 'joi';

const kkiapayKey = Joi.string()
  .empty('')
  .when('PAYMENTS_PROVIDER', { is: 'kkiapay', then: Joi.required(), otherwise: Joi.optional() });

const difyKey = Joi.string()
  .empty('')
  .when('DIFY_BASE_URL', { is: Joi.exist(), then: Joi.required(), otherwise: Joi.optional() });

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().default(3000),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .required(),
  JWT_SECRET: Joi.string().min(32).required(),
  ALLOWED_ORIGINS: Joi.string().allow('').default(''),
  TRUST_PROXY: Joi.string().allow('').default('false'),
  PUBLIC_BASE_URL: Joi.string().uri().default('http://localhost:3000'),
  /** Membres de l'équipe : aucun droit d'administration sans second facteur (MFC-13A). */
  STAFF_MFA_REQUIRED: Joi.boolean()
    .default(true)
    .when('NODE_ENV', { is: 'production', then: Joi.valid(true) }),
  STORAGE_DIR: Joi.string().default('storage'),
  PRIVATE_STORAGE_DIR: Joi.string().default('storage-private'),
  PRIVATE_STORAGE_KEY: Joi.string()
    .base64()
    .required()
    .custom((value: string) => {
      if (Buffer.from(value, 'base64').length !== 32) throw new Error('32 octets attendus');
      return value;
    })
    .messages({ 'any.custom': 'PRIVATE_STORAGE_KEY doit contenir 32 octets encodés en base64.' }),
  MESSAGE_SENDER: Joi.string()
    .valid('console')
    .default('console')
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.required().invalid('console').messages({
        'any.invalid':
          'MESSAGE_SENDER=console écrit les OTP dans les journaux : interdit en production.',
      }),
    }),
  /** fcm : Firebase Cloud Messaging (D-061). console : écrit les push dans les journaux. */
  PUSH_SENDER: Joi.string()
    .valid('console', 'fcm')
    .default('console')
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.required().invalid('console').messages({
        'any.invalid': 'PUSH_SENDER=console ne remet aucun push : interdit en production.',
      }),
    }),
  /** Clé JSON du compte de service Firebase, hors du dépôt. Exigée avec PUSH_SENDER=fcm. */
  FCM_SERVICE_ACCOUNT_FILE: Joi.string().when('PUSH_SENDER', {
    is: 'fcm',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  /** Secret partagé des accusés de réception des fournisseurs (MFC-09F). Absent : route fermée. */
  NOTIFICATIONS_WEBHOOK_SECRET: Joi.string().empty('').min(32).optional(),
  /** File de tâches BullMQ (échéances des réservations). docker compose expose Redis sur 6380. */
  /** Dify auto-hébergé (D-107), avec /v1. Vide : assistant, résumés et traductions indisponibles. */
  DIFY_BASE_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .empty('')
    .when('NODE_ENV', { is: 'production', then: Joi.string().uri({ scheme: ['https'] }) }),
  DIFY_CHAT_KEY: difyKey,
  DIFY_WORKFLOW_KEY: difyKey,
  REDIS_URL: Joi.string()
    .uri({ scheme: ['redis', 'rediss'] })
    .default('redis://localhost:6380'),
  /** kkiapay : prestataire réel. fake : simulé, piloté par les routes simulate-*. */
  PAYMENTS_PROVIDER: Joi.string()
    .valid('fake', 'kkiapay')
    .default('fake')
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.required().invalid('fake').messages({
        'any.invalid':
          'PAYMENTS_PROVIDER=fake confirme des paiements sans encaissement : interdit en production.',
      }),
    }),
  /** Clés du tableau de bord KKiaPay (Développeurs > Clés d'API). La clé publique va dans l'app. */
  KKIAPAY_PUBLIC_KEY: kkiapayKey,
  KKIAPAY_PRIVATE_KEY: kkiapayKey,
  KKIAPAY_SECRET_KEY: kkiapayKey,
  /** true : bac à sable, aucun argent réel. */
  KKIAPAY_SANDBOX: Joi.boolean()
    .default(true)
    .when('PAYMENTS_PROVIDER', {
      is: 'kkiapay',
      then: Joi.when('NODE_ENV', { is: 'production', then: Joi.required() }),
    }),
  /**
   * Secret des webhooks du prestataire : HMAC du corps (fake) ou « hash secret » saisi dans le
   * tableau de bord (KKiaPay). Valeur par défaut réservée au prestataire simulé.
   */
  PAYMENTS_WEBHOOK_SECRET: Joi.string()
    .empty('')
    .min(32)
    .default('dev-only-fake-payments-webhook-secret-0000')
    .when('NODE_ENV', { is: 'production', then: Joi.required() })
    .when('PAYMENTS_PROVIDER', { is: 'kkiapay', then: Joi.required() }),
});
