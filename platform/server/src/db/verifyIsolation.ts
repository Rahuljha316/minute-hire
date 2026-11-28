import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/database.js';
import { allModels } from '../models/index.js';
import { EXPECTED_TABLES, SCHEMA } from './constants.js';

export type CheckStatus = 'pass' | 'fail' | 'skip';

export interface IsolationCheck {
  check: string;
  status: CheckStatus;
  detail: string;
}

export interface IsolationResult {
  ok: boolean;
  checks: IsolationCheck[];
}

export interface IsolationOptions {
  /**
   * Check 2: the expected sorted list of public tables (from `db:snapshot-public`).
   * Omitted → check 2 is skipped. The public schema may legitimately already contain tables
   * with our names (e.g. public.users from another project), so check 2 never inspects names;
   * it only proves that public did not change.
   */
  publicSnapshot?: readonly string[];
}

const sorted = (xs: readonly string[]) => [...xs].sort((a, b) => a.localeCompare(b));
const result = (ok: boolean): CheckStatus => (ok ? 'pass' : 'fail');

/** Sorted names of every table in public. Read-only. */
export async function listPublicTables(): Promise<string[]> {
  const rows = await sequelize.query<{ table_name: string }>(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`,
    { type: QueryTypes.SELECT },
  );
  return sorted(rows.map((r) => r.table_name));
}

/** Reads a snapshot file: one table name per line, blank lines ignored. */
export function readPublicSnapshot(file: string): string[] {
  return sorted(
    readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean),
  );
}

/**
 * PLAN.md §4.3. Read-only: only SELECTs from the catalogs.
 * Checks 1, 3 and 4 always run (and are what blocks startup); check 2 runs only with a snapshot.
 */
export async function verifyIsolation(options: IsolationOptions = {}): Promise<IsolationResult> {
  const checks: IsolationCheck[] = [];

  // 1. Exactly the expected tables in minutehire.
  const inSchema = await sequelize.query<{ table_name: string }>(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = :schema`,
    { replacements: { schema: SCHEMA }, type: QueryTypes.SELECT },
  );
  const actual = sorted(inSchema.map((r) => r.table_name));
  const expected = sorted(EXPECTED_TABLES);
  const missing = expected.filter((t) => !actual.includes(t));
  const extra = actual.filter((t) => !expected.includes(t));
  checks.push({
    check: `1. exactly ${expected.length} tables in ${SCHEMA}`,
    status: result(missing.length === 0 && extra.length === 0),
    detail:
      missing.length || extra.length
        ? [missing.length && `missing: ${missing.join(', ')}`, extra.length && `unexpected: ${extra.join(', ')}`]
            .filter(Boolean)
            .join('; ')
        : actual.join(', '),
  });

  // 2. public unchanged compared with a snapshot taken before MinuteHire touched the database.
  if (options.publicSnapshot) {
    const before = sorted(options.publicSnapshot);
    const now = await listPublicTables();
    const added = now.filter((t) => !before.includes(t));
    const removed = before.filter((t) => !now.includes(t));
    checks.push({
      check: '2. public tables match the snapshot',
      status: result(added.length === 0 && removed.length === 0),
      detail:
        added.length || removed.length
          ? [added.length && `added: ${added.join(', ')}`, removed.length && `removed: ${removed.join(', ')}`]
              .filter(Boolean)
              .join('; ')
          : `${now.length} public tables, identical to the snapshot`,
    });
  } else {
    checks.push({
      check: '2. public tables match the snapshot',
      status: 'skip',
      detail: 'skipped (no snapshot)',
    });
  }

  // 3. Every model resolves to the minutehire schema.
  const tableOf = (m: (typeof allModels)[number]) =>
    m.getTableName() as unknown as string | { schema?: string; tableName: string };
  const wrongModels = allModels.filter((m) => {
    const t = tableOf(m);
    return typeof t === 'string' || t.schema !== SCHEMA;
  });
  checks.push({
    check: `3. every model's getTableName() is in ${SCHEMA}`,
    status: result(wrongModels.length === 0),
    detail: wrongModels.length
      ? `outside ${SCHEMA}: ${wrongModels.map((m) => m.name).join(', ')}`
      : allModels.map((m) => `${SCHEMA}.${(tableOf(m) as { tableName: string }).tableName}`).join(', '),
  });

  // 4. Every foreign key touching minutehire stays inside minutehire.
  const fks = await sequelize.query<{ name: string; src: string; tgt: string; target: string }>(
    `SELECT c.conname AS name, sn.nspname AS src, tn.nspname AS tgt, tc.relname AS target
       FROM pg_constraint c
       JOIN pg_namespace sn ON sn.oid = c.connamespace
       JOIN pg_class tc ON tc.oid = c.confrelid
       JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE c.contype = 'f' AND (sn.nspname = :schema OR tn.nspname = :schema)`,
    { replacements: { schema: SCHEMA }, type: QueryTypes.SELECT },
  );
  const leaking = fks.filter((fk) => fk.src !== SCHEMA || fk.tgt !== SCHEMA);
  checks.push({
    check: `4. every foreign key stays inside ${SCHEMA}`,
    status: result(fks.length > 0 && leaking.length === 0),
    detail: leaking.length
      ? `crossing schemas: ${leaking.map((fk) => `${fk.src}.${fk.name} -> ${fk.tgt}.${fk.target}`).join(', ')}`
      : fks.length
        ? `${fks.length} foreign keys, all in ${SCHEMA}`
        : 'no foreign keys found (migrations not applied?)',
  });

  return { ok: checks.every((c) => c.status !== 'fail'), checks };
}

export function formatIsolation(r: IsolationResult): string {
  const w = Math.max(...r.checks.map((c) => c.check.length));
  const lines = r.checks.map((c) => `${c.status.toUpperCase().padEnd(4)}  ${c.check.padEnd(w)}  ${c.detail}`);
  return [...lines, `${r.ok ? 'PASS' : 'FAIL'}  schema isolation`].join('\n');
}

// npm run db:verify [-- --public-snapshot <file>]
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const args = process.argv.slice(2);
    const i = args.indexOf('--public-snapshot');
    if (i !== -1 && !args[i + 1]) throw new Error('--public-snapshot needs a file path');
    const publicSnapshot = i !== -1 ? readPublicSnapshot(args[i + 1]) : undefined;

    const r = await verifyIsolation({ publicSnapshot });
    console.log(formatIsolation(r));
    process.exitCode = r.ok ? 0 : 1;
  } catch (err) {
    console.error('FAIL  could not run isolation checks:', (err as Error).message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}
