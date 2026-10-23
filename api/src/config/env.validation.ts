import Joi from 'joi';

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
  /** console : écrit les notifications push dans les journaux, aucun fournisseur réel (D-061). */
  PUSH_SENDER: Joi.string()
    .valid('console')
    .default('console')
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.required().invalid('console').messages({
        'any.invalid': 'PUSH_SENDER=console ne remet aucun push : interdit en production.',
      }),
    }),
  /** Secret partagé des accusés de réception des fournisseurs (MFC-09F). Absent : route fermée. */
  NOTIFICATIONS_WEBHOOK_SECRET: Joi.string().empty('').min(32).optional(),
  /** File de tâches BullMQ (échéances des réservations). docker compose expose Redis sur 6380. */
  REDIS_URL: Joi.string()
    .uri({ scheme: ['redis', 'rediss'] })
    .default('redis://localhost:6380'),
  /**
   * fake : prestataire simulé (MFC-06), piloté par les routes d'administration simulate-*. Aucun
   * prestataire réel tant que D-007 n'est pas tranché : la production refuse de démarrer.
   */
  PAYMENTS_PROVIDER: Joi.string()
    .valid('fake')
    .default('fake')
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.required().invalid('fake').messages({
        'any.invalid':
          'PAYMENTS_PROVIDER=fake confirme des paiements sans encaissement : interdit en production.',
      }),
    }),
  /** Secret de signature des webhooks du prestataire (HMAC). Valeur de développement par défaut. */
  PAYMENTS_WEBHOOK_SECRET: Joi.string()
    .empty('')
    .min(32)
    .default('dev-only-fake-payments-webhook-secret-0000')
    .when('NODE_ENV', { is: 'production', then: Joi.required() }),
});
