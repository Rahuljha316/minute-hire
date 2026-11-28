import { SCHEMA } from '../constants.js';
import type { Migration } from './_types.js';

// Idempotent: the Umzug bootstrap already ran the same statement, so this normally does nothing.
export const up: Migration = async ({ context: { sequelize } }) => {
  await sequelize.query(`CREATE SCHEMA IF NOT EXISTS ${SCHEMA}`);
};

// Application code never drops the schema (PLAN.md §4.1 rule 2).
export const down: Migration = async () => {};
