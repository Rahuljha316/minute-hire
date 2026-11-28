import { Sequelize, type Options } from 'sequelize';
import { env } from './env.js';

// Sequelize v6 reads `searchPath` at runtime (lib/sequelize.js) but its typings omit it.
type PgOptions = Options & { searchPath: string };

// PLAN.md §4.2. Every object lives in env.DB_SCHEMA; never call sequelize.sync().
const options: PgOptions = {
  dialect: 'postgres',
  logging: false,
  schema: env.DB_SCHEMA,
  searchPath: env.DB_SCHEMA,
  dialectOptions: {
    prependSearchPath: true,
    ssl: env.DB_SSL ? { require: true, rejectUnauthorized: false } : false,
  },
  define: { schema: env.DB_SCHEMA, underscored: true, timestamps: true },
  pool: { max: 5, min: 0, idle: 10_000 },
};

export const sequelize = new Sequelize(env.DATABASE_URL, options);
