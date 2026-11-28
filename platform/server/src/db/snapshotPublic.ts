import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { sequelize } from '../config/database.js';
import { listPublicTables } from './verifyIsolation.js';

/**
 * npm run db:snapshot-public -- <file>
 * Writes the sorted list of public tables (one per line). Take it BEFORE MinuteHire first
 * touches a database, then compare with `npm run db:verify -- --public-snapshot <file>`.
 */
const file = process.argv[2];
try {
  if (!file) throw new Error('Usage: npm run db:snapshot-public -- <file>');
  const tables = await listPublicTables();
  writeFileSync(file, tables.join('\n') + (tables.length ? '\n' : ''), 'utf8');
  console.log(`Wrote ${tables.length} public table name(s) to ${path.resolve(file)}`);
} catch (err) {
  console.error('[db]', (err as Error).message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
