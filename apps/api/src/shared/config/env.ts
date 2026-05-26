import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().url(),
  FIELD_ENCRYPTION_KEY_ID: z.string().min(1),
  FIELD_ENCRYPTION_MASTER_KEY_BASE64: z.string().min(32),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  PASSWORD_PEPPER: z.string().min(16)
});

export const env = schema.parse(process.env);
