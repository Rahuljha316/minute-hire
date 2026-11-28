/**
 * Fresh-database check helper (PLAN.md §4.6): drops and recreates the LOCAL database named in
 * server/.env DATABASE_URL. Credentials are read from .env, never passed on the command line,
 * and never printed. Refuses anything that is not localhost and minutehire_dev / *_test.
 *
 *   npm run db:recreate:local
 */
import { config as loadDotenv } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadDotenv({ path: path.join(serverRoot, '.env'), quiet: true });

const raw = process.env.DATABASE_URL;
if (!raw) {
  console.error('DATABASE_URL is not set in server/.env');
  process.exit(1);
}

const url = new URL(raw);
const dbName = decodeURIComponent(url.pathname.replace(/^\//, ''));
const isLocal = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname);
const isAllowedName = /^minutehire_(dev|test)$/.test(dbName);

if (!isLocal || !isAllowedName) {
  console.error(`Refusing: only a local minutehire_dev or minutehire_test database may be recreated (got "${dbName}" on a ${isLocal ? 'local' : 'REMOTE'} host).`);
  process.exit(1);
}

// Connect to the maintenance database on the same server with the same credentials.
const admin = new URL(raw);
admin.pathname = '/postgres';
const client = new pg.Client({ connectionString: admin.toString() });

try {
  await client.connect();
  await client.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
  await client.query(`CREATE DATABASE "${dbName}"`);
  console.log(`Recreated empty database ${dbName} on ${url.hostname}.`);
} catch (err) {
  console.error('Failed:', (err as Error).message);
  process.exitCode = 1;
} finally {
  await client.end();
}
