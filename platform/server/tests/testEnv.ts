import { config as loadDotenv } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LOCAL_HOSTS = ['localhost', '127.0.0.1'];
const TEST_DB = 'minutehire_test';

/**
 * Points the process at the LOCAL minutehire_test database (PLAN.md §8.1).
 * Uses TEST_DATABASE_URL if set, otherwise server/.env DATABASE_URL with the database renamed.
 * Throws unless the host is localhost/127.0.0.1 and the database name ends in _test.
 * Never prints the URL.
 */
export function applyTestEnv(): string {
  const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  loadDotenv({ path: path.join(serverRoot, '.env'), quiet: true });

  const source = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (!source) throw new Error('[tests] Set TEST_DATABASE_URL or DATABASE_URL (server/.env).');

  const url = new URL(source);
  if (!process.env.TEST_DATABASE_URL) url.pathname = `/${TEST_DB}`;
  const dbName = decodeURIComponent(url.pathname.slice(1));

  if (!LOCAL_HOSTS.includes(url.hostname) || !dbName.endsWith('_test')) {
    throw new Error(
      `[tests] Refusing to run: the test database must be on localhost/127.0.0.1 and its name must end in _test (got "${dbName}" on "${url.hostname}").`,
    );
  }

  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = url.toString();
  process.env.DB_SCHEMA = 'minutehire';
  process.env.DB_SSL = 'false';
  return url.toString();
}
