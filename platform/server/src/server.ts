// 1. Validate environment variables (env.ts exits with a clear message if invalid).
import { env } from './config/env.js';
import { sequelize } from './config/database.js';
import { bootstrapUmzug } from './db/umzug.js';
import { formatIsolation, verifyIsolation } from './db/verifyIsolation.js';
import { createApp } from './app.js';

async function start() {
  // 2. Umzug bootstrap (authenticate, CREATE SCHEMA IF NOT EXISTS), then apply migrations.
  const { migrator, seeder } = await bootstrapUmzug();
  const migrated = await migrator.up();
  console.log(`[startup] migrations: ${migrated.length} applied now`);

  // 3. Idempotent seed.
  const seeded = await seeder.up();
  console.log(`[startup] seeds: ${seeded.length} run now`);

  // 4. Schema isolation: checks 1, 3 and 4 (check 2 needs a public snapshot and runs via
  //    db:verify). Refuse to start if any of them fails.
  const isolation = await verifyIsolation();
  if (!isolation.ok) {
    console.error(`[startup] schema isolation check FAILED, refusing to start:\n${formatIsolation(isolation)}`);
    await sequelize.close();
    process.exit(1);
  }
  console.log('[startup] schema isolation: ok');

  // 5. Listen.
  const server = createApp().listen(env.PORT, () => {
    console.log(`[server] MinuteHire API on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    console.log(`[server] Swagger UI on http://localhost:${env.PORT}/swagger`);
  });

  function shutdown(signal: string) {
    console.log(`[server] ${signal} received, shutting down`);
    server.close(() => {
      sequelize.close().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch(async (err) => {
  console.error('[startup] failed:', (err as Error).message);
  await sequelize.close().catch(() => {});
  process.exit(1);
});
