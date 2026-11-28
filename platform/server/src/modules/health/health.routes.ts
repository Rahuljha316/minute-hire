import { Router } from 'express';
import { QueryTypes } from 'sequelize';
import { env } from '../../config/env.js';
import { sequelize } from '../../config/database.js';
import { VERSION } from '../../version.js';

export const healthRouter = Router();

async function checkDb(): Promise<'ok' | 'error'> {
  try {
    await sequelize.authenticate();
    await sequelize.query('SELECT 1', { type: QueryTypes.SELECT });
    return 'ok';
  } catch (err) {
    console.error('[health] database check failed:', (err as Error).message);
    return 'error';
  }
}

healthRouter.get('/', async (_req, res) => {
  const db = await checkDb();
  res.status(db === 'ok' ? 200 : 503).json({
    status: db === 'ok' ? 'ok' : 'degraded',
    env: 'ok', // env.ts exits at startup if validation fails, so reaching here means it passed
    db,
    schema: env.DB_SCHEMA,
    migrations: 'not set up yet',
    uptime: Math.round(process.uptime()),
    version: VERSION,
  });
});
