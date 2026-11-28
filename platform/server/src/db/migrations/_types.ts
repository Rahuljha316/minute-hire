import { Op, type QueryInterface, type Sequelize } from 'sequelize';
import type { MigrationFn } from 'umzug';
import { SCHEMA } from '../constants.js';

export interface MigrationContext {
  queryInterface: QueryInterface;
  sequelize: Sequelize;
}

export type Migration = MigrationFn<MigrationContext>;

/** Every queryInterface call gets an explicit { tableName, schema } (PLAN.md §4.1 rule 3). */
export const table = (tableName: string) => ({ tableName, schema: SCHEMA });

/** CHECK (column IN (...)) as a named constraint, instead of a native ENUM (PLAN.md §4.2). */
export function addInCheck(
  qi: QueryInterface,
  tableName: string,
  column: string,
  values: readonly string[],
) {
  return qi.addConstraint(table(tableName), {
    type: 'check',
    name: `${tableName}_${column}_check`,
    fields: [column],
    where: { [column]: { [Op.in]: [...values] } },
  });
}
