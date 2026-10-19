import Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().default(3000),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .required(),
  JWT_SECRET: Joi.string().min(32).required(),
  ALLOWED_ORIGINS: Joi.string().allow('').default(''),
  PUBLIC_BASE_URL: Joi.string().uri().default('http://localhost:3000'),
  STORAGE_DIR: Joi.string().default('storage'),
  MESSAGE_SENDER: Joi.string()
    .valid('console')
    .default('console')
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.invalid('console').messages({
        'any.invalid':
          'MESSAGE_SENDER=console écrit les OTP dans les journaux : interdit en production.',
      }),
    }),
});
