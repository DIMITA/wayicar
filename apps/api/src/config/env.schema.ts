import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  DATABASE_URL: z.string().url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_TTL: z.coerce.number().int().default(900),
  JWT_REFRESH_TTL: z.coerce.number().int().default(2_592_000),
  CLOUDINARY_CLOUD_NAME: z.string(),
  CLOUDINARY_API_KEY: z.string(),
  CLOUDINARY_API_SECRET: z.string(),
  FIREBASE_ADMIN_SDK_JSON: z.string().optional(),
  FIREBASE_ADMIN_SDK_PATH: z.string().optional(),
  TWILIO_ACCOUNT_SID: z.string(),
  TWILIO_AUTH_TOKEN: z.string(),
  TWILIO_WHATSAPP_FROM: z.string(),
  TWILIO_SMS_FROM: z.string(),
  KYC_AGENT_WHATSAPP_NUMBERS: z.string().default(''),
  ADMIN_SERVICE_TOKEN: z.string().min(32),
}).refine(
  (env) => env.FIREBASE_ADMIN_SDK_JSON || env.FIREBASE_ADMIN_SDK_PATH,
  { message: 'Provide either FIREBASE_ADMIN_SDK_JSON or FIREBASE_ADMIN_SDK_PATH' },
);

export type Env = z.infer<typeof envSchema>;
