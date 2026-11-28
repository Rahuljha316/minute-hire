import { sequelize } from '../config/database.js';
import { bootstrapUmzug } from './umzug.js';

/**
 * npm run db:migrate          apply pending migrations
 * npm run db:migrate:undo     revert the last migration (add -- --all to revert every one)
 * npm run db:seed             run pending seeds (idempotent)
 * npm run db:status           applied / pending migrations and seeds
 */
async function main(command: string | undefined, args: string[]) {
  const { migrator, seeder } = await bootstrapUmzug();

  switch (command) {
    case 'migrate': {
      const ran = await migrator.up();
      console.log(ran.length ? `Applied ${ran.length} migration(s).` : 'No pending migrations.');
      break;
    }
    case 'undo': {
      const reverted = args.includes('--all') ? await migrator.down({ to: 0 }) : await migrator.down();
      console.log(reverted.length ? `Reverted ${reverted.map((m) => m.name).join(', ')}.` : 'Nothing to revert.');
      break;
    }
    case 'seed': {
      const ran = await seeder.up();
      console.log(ran.length ? `Ran ${ran.length} seed(s).` : 'No pending seeds.');
      break;
    }
    case 'status': {
      for (const [label, u] of [['migrations', migrator], ['seeds', seeder]] as const) {
        const [done, pending] = await Promise.all([u.executed(), u.pending()]);
        console.log(`${label}: ${done.length} applied, ${pending.length} pending`);
        for (const m of done) console.log(`  [x] ${m.name}`);
        for (const m of pending) console.log(`  [ ] ${m.name}`);
      }
      break;
    }
    default:
      throw new Error(`Unknown command "${command}". Use migrate | undo | seed | status.`);
  }
}

try {
  await main(process.argv[2], process.argv.slice(3));
} catch (err) {
  console.error('[db]', (err as Error).message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
