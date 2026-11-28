import { SequelizeStorage, Umzug } from 'umzug';
import { env } from '../config/env.js';
import { sequelize } from '../config/database.js';
import '../models/index.js';
import { SCHEMA } from './constants.js';
import type { MigrationContext } from './migrations/_types.js';
import * as m0000 from './migrations/0000-create-schema.js';
import * as m0001 from './migrations/0001-create-users.js';
import * as m0002 from './migrations/0002-create-conversations.js';
import * as m0003 from './migrations/0003-create-messages.js';
import * as m0004 from './migrations/0004-create-activity-logs.js';
import * as s0001 from './seeders/0001-demo-users.js';
import * as s0002 from './seeders/0002-dev-sample-data.js';

// Listed explicitly (not globbed) so the same code runs from src/*.ts (tsx) and dist/*.js.
const MIGRATIONS = [
  ['0000-create-schema', m0000],
  ['0001-create-users', m0001],
  ['0002-create-conversations', m0002],
  ['0003-create-messages', m0003],
  ['0004-create-activity-logs', m0004],
] as const;

const SEEDERS = [
  ['0001-demo-users', s0001],
  ['0002-dev-sample-data', s0002],
] as const;

export type Migrator = Umzug<MigrationContext>;

export interface Umzugs {
  migrator: Migrator;
  seeder: Migrator;
}

let cached: Promise<Umzugs> | undefined;

/**
 * PLAN.md §4.2 bootstrap order:
 *   1. sequelize.authenticate()
 *   2. CREATE SCHEMA IF NOT EXISTS, before any SequelizeStorage exists, so Umzug can read
 *      minutehire."SequelizeMeta" on a completely fresh database
 *   3. migrator (SequelizeMeta) and seeder (SequelizeData), both in the minutehire schema
 */
export function bootstrapUmzug(): Promise<Umzugs> {
  cached ??= (async () => {
    if (env.DB_SCHEMA !== SCHEMA) {
      throw new Error(`DB_SCHEMA must be "${SCHEMA}"`);
    }
    await sequelize.authenticate();
    await sequelize.query(`CREATE SCHEMA IF NOT EXISTS ${SCHEMA}`);

    const context: MigrationContext = { queryInterface: sequelize.getQueryInterface(), sequelize };
    const logger = env.NODE_ENV === 'test' ? undefined : console;

    const migrator: Migrator = new Umzug({
      migrations: MIGRATIONS.map(([name, mod]) => ({ name, up: mod.up, down: mod.down })),
      context,
      storage: new SequelizeStorage({ sequelize, schema: SCHEMA, tableName: 'SequelizeMeta', modelName: 'SequelizeMeta' }),
      logger,
    });

    const seeder: Migrator = new Umzug({
      migrations: SEEDERS.map(([name, mod]) => ({ name, up: mod.up, down: mod.down })),
      context,
      // Distinct modelName: SequelizeStorage reuses an already-defined model with the same name.
      storage: new SequelizeStorage({ sequelize, schema: SCHEMA, tableName: 'SequelizeData', modelName: 'SequelizeData' }),
      logger,
    });

    return { migrator, seeder };
  })();
  cached.catch(() => (cached = undefined));
  return cached;
}

export async function migrationStatus() {
  const { migrator } = await bootstrapUmzug();
  const [executed, pending] = await Promise.all([migrator.executed(), migrator.pending()]);
  return { applied: executed.length, pending: pending.length };
}
