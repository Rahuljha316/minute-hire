import { Router } from 'express';
import { QueryTypes } from 'sequelize';
import { env } from '../../config/env.js';
import { sequelize } from '../../config/database.js';
import { migrationStatus } from '../../db/umzug.js';
import { verifyIsolation } from '../../db/verifyIsolation.js';
import { VERSION } from '../../version.js';

export const healthRouter = Router();

async function checkDb(): Promise<'ok' | 'error'> {
  try {
    await sequelize.query('SELECT 1', { type: QueryTypes.SELECT });
    return 'ok';
  } catch (err) {
    console.error('[health] database check failed:', (err as Error).message);
    return 'error';
  }
}

async function checkMigrations() {
  try {
    return await migrationStatus();
  } catch (err) {
    console.error('[health] migration status failed:', (err as Error).message);
    return 'error' as const;
  }
}

async function checkIsolation(): Promise<'ok' | 'error'> {
  try {
    return (await verifyIsolation()).ok ? 'ok' : 'error';
  } catch (err) {
    console.error('[health] isolation check failed:', (err as Error).message);
    return 'error';
  }
}

healthRouter.get('/', async (_req, res) => {
  const db = await checkDb();
  const [migrations, isolation] =
    db === 'ok' ? await Promise.all([checkMigrations(), checkIsolation()]) : (['error', 'error'] as const);

  const healthy =
    db === 'ok' && isolation === 'ok' && migrations !== 'error' && migrations.pending === 0;

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    env: 'ok', // env.ts exits at startup if validation fails, so reaching here means it passed
    db,
    schema: env.DB_SCHEMA,
    migrations,
    isolation,
    uptime: Math.round(process.uptime()),
    version: VERSION,
  });
});
