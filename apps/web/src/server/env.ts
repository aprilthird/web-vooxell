import 'server-only';
import { z } from 'zod';
import { ENVIRONMENTS } from '@/config/environments';

/**
 * Server environment variables, validated with zod on first use.
 * 'server-only' makes the build fail if any client component imports this
 * module: credentials can never end up in the browser bundle.
 */
const booleanFlag = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

const envSchema = z.object({
  APP_ENV: z.enum(ENVIRONMENTS).default('local'),
  DB_SERVER: z.string().min(1),
  DB_PORT: z.coerce.number().int().positive().default(1433),
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_ENCRYPT: booleanFlag.default(true),
  DB_TRUST_SERVER_CERTIFICATE: booleanFlag.default(false),
  APP_USER: z.string().min(1).max(100),
  RECALCULATION_DURATION_MS: z.coerce.number().int().min(1000).default(60_000),
  RECALCULATION_FAILURE_RATE: z.coerce.number().min(0).max(1).default(0.2),
});

export type ServerEnv = z.infer<typeof envSchema>;

let cache: ServerEnv | undefined;

export function env(): ServerEnv {
  if (!cache) {
    const result = envSchema.safeParse(process.env);
    if (!result.success) {
      const detail = result.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ');
      throw new Error(`Invalid environment configuration (check .env): ${detail}`);
    }
    cache = result.data;
  }
  return cache;
}
