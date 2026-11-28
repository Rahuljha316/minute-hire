import { QueryTypes } from 'sequelize';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sequelize } from '../src/config/database.js';
import { bootstrapUmzug } from '../src/db/umzug.js';
import { listPublicTables, verifyIsolation } from '../src/db/verifyIsolation.js';
import { User } from '../src/models/index.js';

/**
 * The production database belongs to another project and very likely already has
 * public.users and public."SequelizeMeta". MinuteHire must work next to them and leave them
 * untouched. Test-only DDL on the LOCAL minutehire_test database.
 */
const dump = async (table: string) =>
  sequelize.query(`SELECT * FROM public.${table} ORDER BY 1`, { type: QueryTypes.SELECT });

const columns = async (table: string) =>
  sequelize.query(
    `SELECT column_name, data_type, is_nullable FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = :table ORDER BY ordinal_position`,
    { replacements: { table }, type: QueryTypes.SELECT },
  );

describe('existing public.users and public."SequelizeMeta" (shared production database)', () => {
  let publicBefore: string[];
  let usersBefore: unknown;
  let metaBefore: unknown;
  let usersColsBefore: unknown;
  let metaColsBefore: unknown;

  beforeAll(async () => {
    await sequelize.query('DROP SCHEMA IF EXISTS minutehire CASCADE');
    await sequelize.query('DROP TABLE IF EXISTS public.users, public."SequelizeMeta"');
    await sequelize.query(
      `CREATE TABLE public.users (id serial PRIMARY KEY, username text NOT NULL, email text);
       INSERT INTO public.users (username, email) VALUES ('legacy1', 'admin@minutehire.dev'), ('legacy2', NULL);
       CREATE TABLE public."SequelizeMeta" (name varchar(255) PRIMARY KEY);
       INSERT INTO public."SequelizeMeta" (name) VALUES ('20200101-other-project'), ('0001-create-users');`,
    );
    publicBefore = await listPublicTables();
    usersBefore = await dump('users');
    metaBefore = await dump('"SequelizeMeta"');
    usersColsBefore = await columns('users');
    metaColsBefore = await columns('SequelizeMeta');
  });

  afterAll(async () => {
    await sequelize.query('DROP TABLE IF EXISTS public.users, public."SequelizeMeta"');
    await sequelize.close();
  });

  it('applies all migrations even though public."SequelizeMeta" lists one of their names', async () => {
    const { migrator } = await bootstrapUmzug();
    expect(await migrator.up()).toHaveLength(5);
    expect(await migrator.up()).toHaveLength(0);
  });

  it('seeds into minutehire.users, not public.users', async () => {
    const { seeder } = await bootstrapUmzug();
    expect((await seeder.up()).length).toBeGreaterThan(0);
    expect(await User.count()).toBe(3);
    const admin = await User.findOne({ where: { email: 'admin@minutehire.dev' } });
    expect(admin?.role).toBe('ADMIN');
  });

  it('passes the startup isolation check (1, 3, 4) with check 2 skipped', async () => {
    const result = await verifyIsolation();
    expect(result.ok).toBe(true);
    expect(result.checks.map((c) => c.status)).toEqual(['pass', 'skip', 'pass', 'pass']);
  });

  it('passes check 2 against a snapshot that already contained both tables', async () => {
    expect(publicBefore).toEqual(expect.arrayContaining(['users', 'SequelizeMeta']));
    const result = await verifyIsolation({ publicSnapshot: publicBefore });
    expect(result.checks.map((c) => c.status)).toEqual(['pass', 'pass', 'pass', 'pass']);
  });

  it('check 2 fails on any difference from the snapshot', async () => {
    const result = await verifyIsolation({ publicSnapshot: [...publicBefore, 'gone_table'] });
    expect(result.ok).toBe(false);
    expect(result.checks[1]).toMatchObject({ status: 'fail', detail: expect.stringContaining('removed: gone_table') });
  });

  it('leaves both public tables and their rows unchanged', async () => {
    expect(await listPublicTables()).toEqual(publicBefore);
    expect(await dump('users')).toEqual(usersBefore);
    expect(await dump('"SequelizeMeta"')).toEqual(metaBefore);
    expect(await columns('users')).toEqual(usersColsBefore);
    expect(await columns('SequelizeMeta')).toEqual(metaColsBefore);
  });
});
