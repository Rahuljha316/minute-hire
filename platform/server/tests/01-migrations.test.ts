import { QueryTypes } from 'sequelize';
import { afterAll, describe, expect, it } from 'vitest';
import { sequelize } from '../src/config/database.js';
import { bootstrapUmzug } from '../src/db/umzug.js';
import { verifyIsolation } from '../src/db/verifyIsolation.js';

const publicTables = async () =>
  (
    await sequelize.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1`,
      { type: QueryTypes.SELECT },
    )
  ).map((r) => r.table_name);

describe('migrations and schema isolation (minutehire_test)', () => {
  let publicBefore: string[];

  afterAll(async () => {
    await sequelize.close();
  });

  it('starts from an empty minutehire schema', async () => {
    const rows = await sequelize.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'minutehire'`,
      { type: QueryTypes.SELECT },
    );
    expect(rows).toHaveLength(0);
    publicBefore = await publicTables();
  });

  it('applies all 5 migrations on the empty schema', async () => {
    const { migrator } = await bootstrapUmzug();
    const ran = await migrator.up();
    expect(ran.map((m) => m.name)).toEqual([
      '0000-create-schema',
      '0001-create-users',
      '0002-create-conversations',
      '0003-create-messages',
      '0004-create-activity-logs',
    ]);
  });

  it('applies nothing on a second run', async () => {
    const { migrator } = await bootstrapUmzug();
    expect(await migrator.up()).toHaveLength(0);
    expect(await migrator.pending()).toHaveLength(0);
  });

  it('creates CHECK constraints (not ENUMs) and the planned indexes', async () => {
    const checks = await sequelize.query<{ conname: string }>(
      `SELECT conname FROM pg_constraint
        WHERE connamespace = 'minutehire'::regnamespace AND contype = 'c' ORDER BY 1`,
      { type: QueryTypes.SELECT },
    );
    expect(checks.map((c) => c.conname)).toEqual([
      'activity_logs_action_check',
      'activity_logs_status_check',
      'activity_logs_user_role_check',
      'conversations_role_context_check',
      'messages_input_mode_check',
      'messages_sender_check',
      'users_role_check',
    ]);

    const enums = await sequelize.query(
      `SELECT 1 FROM pg_type WHERE typnamespace = 'minutehire'::regnamespace AND typtype = 'e'`,
      { type: QueryTypes.SELECT },
    );
    expect(enums).toHaveLength(0);

    const indexes = await sequelize.query<{ indexname: string; indexdef: string }>(
      `SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'minutehire' AND indexname LIKE '%\\_idx'`,
      { type: QueryTypes.SELECT },
    );
    const byName = Object.fromEntries(indexes.map((i) => [i.indexname, i.indexdef]));
    expect(Object.keys(byName).sort()).toEqual([
      'activity_logs_action_idx',
      'activity_logs_created_at_idx',
      'activity_logs_user_id_idx',
      'activity_logs_user_role_idx',
      'conversations_user_id_updated_at_idx',
      'messages_conversation_id_created_at_idx',
    ]);
    expect(byName.activity_logs_created_at_idx).toMatch(/created_at DESC/);
  });

  it('rejects an invalid role at the database level', async () => {
    await expect(
      sequelize.query(
        `INSERT INTO minutehire.users (name, email, password_hash, role) VALUES ('x', 'x@x.dev', 'x', 'SUPERUSER')`,
      ),
    ).rejects.toThrow(/users_role_check/);
  });

  it('every down migration works, then up again restores everything', async () => {
    const { migrator } = await bootstrapUmzug();
    const reverted = await migrator.down({ to: 0 });
    expect(reverted).toHaveLength(5);

    const left = await sequelize.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'minutehire'`,
      { type: QueryTypes.SELECT },
    );
    expect(left.map((r) => r.table_name)).toEqual(['SequelizeMeta']);

    expect(await migrator.up()).toHaveLength(5);
  });

  it('seeds idempotently', async () => {
    const { seeder } = await bootstrapUmzug();
    expect((await seeder.up()).length).toBeGreaterThan(0);
    expect(await seeder.up()).toHaveLength(0);
    const [{ n }] = await sequelize.query<{ n: string }>(
      `SELECT count(*) AS n FROM minutehire.users`,
      { type: QueryTypes.SELECT },
    );
    expect(Number(n)).toBe(3);
  });

  it('passes all four db:verify isolation checks, including the public snapshot', async () => {
    const result = await verifyIsolation({ publicSnapshot: publicBefore });
    for (const c of result.checks) expect(c, c.check).toMatchObject({ status: 'pass' });
    expect(result.ok).toBe(true);
  });

  it('leaves the public schema unchanged', async () => {
    expect(await publicTables()).toEqual(publicBefore);
  });
});
