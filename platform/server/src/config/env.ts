import { config as loadDotenv } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// server/.env, resolved the same way from src/config (tsx) and dist/config (built).
// A missing file is fine: production sets real environment variables instead.
const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
loadDotenv({ path: path.join(serverRoot, '.env'), quiet: true });

const booleanString = z
  .enum(['true', 'false'], { message: 'must be "true" or "false"' })
  .default('false')
  .transform((v) => v === 'true');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z
    .string({ required_error: 'is required' })
    .min(1, 'is required')
    .regex(/^postgres(ql)?:\/\//, 'must be a postgres:// or postgresql:// URL'),
  DB_SCHEMA: z
    .string()
    .regex(/^[a-z_][a-z0-9_]*$/, 'must be a lowercase SQL identifier')
    .default('minutehire'),
  DB_SSL: booleanString,
  JWT_SECRET: z.string({ required_error: 'is required' }).min(32, 'must be at least 32 characters'),
  // Required unless NODE_ENV=test (tests mock the provider); checked in loadEnv().
  GEMINI_API_KEY: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? v.trim() : undefined)),
  GEMINI_MODEL: z
    .string()
    .regex(/^[a-z0-9][a-z0-9.-]*$/, 'must be a Gemini model id, e.g. gemini-3.5-flash-lite')
    .default('gemini-3.5-flash-lite'),
  // Tried once if GEMINI_MODEL is still overloaded (503) or rate limited (429) after one retry.
  GEMINI_FALLBACK_MODEL: z
    .string()
    .regex(/^[a-z0-9][a-z0-9.-]*$/, 'must be a Gemini model id, e.g. gemini-3.5-flash-lite')
    .default('gemini-3.5-flash-lite'),
  SEED_ADMIN_PASSWORD: z.string({ required_error: 'is required' }).min(8, 'must be at least 8 characters'),
  SEED_TEACHER_PASSWORD: z.string({ required_error: 'is required' }).min(8, 'must be at least 8 characters'),
  SEED_STUDENT_PASSWORD: z.string({ required_error: 'is required' }).min(8, 'must be at least 8 characters'),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  // Treat empty strings as unset so defaults apply and "required" errors are clear.
  const raw = Object.fromEntries(
    Object.keys(envSchema.shape).map((k) => [k, process.env[k] === '' ? undefined : process.env[k]]),
  );
  const parsed = envSchema
    .superRefine((e, ctx) => {
      if (e.NODE_ENV !== 'test' && !e.GEMINI_API_KEY) {
        ctx.addIssue({ code: 'custom', path: ['GEMINI_API_KEY'], message: 'is required (except when NODE_ENV=test)' });
      }
    })
    .safeParse(raw);
  if (!parsed.success) {
    // Report variable names and rules only, never the values.
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    console.error(
      `[env] Invalid environment configuration:\n${lines.join('\n')}\n` +
      `[env] Set these variables (locally: copy server/.env.example to server/.env).`,
    );
    process.exit(1);
  }
  return parsed.data;
}

export const env = loadEnv();
export const isProd = env.NODE_ENV === 'production';
export const SERVER_ROOT = serverRoot;
