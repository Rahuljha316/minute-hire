import pg from 'pg';
import { applyTestEnv } from './testEnv.js';

/**
 * Runs once per `npm test`: drop and recreate the minutehire schema in the LOCAL
 * minutehire_test database, so every run starts from an empty schema. Test-only code;
 * the application itself never drops a schema.
 */
export default async function globalSetup() {
  const url = applyTestEnv();
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('DROP SCHEMA IF EXISTS minutehire CASCADE');
    await client.query('CREATE SCHEMA minutehire');
    // Left over only if 03-public-collision.test.ts crashed before its cleanup.
    await client.query('DROP TABLE IF EXISTS public.users, public."SequelizeMeta"');
  } finally {
    await client.end();
  }
}
