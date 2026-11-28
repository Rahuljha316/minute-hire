import { DataTypes } from 'sequelize';
import { ROLES } from '../constants.js';
import { addInCheck, table, type Migration } from './_types.js';

export const up: Migration = async ({ context: { queryInterface: qi, sequelize } }) => {
  await qi.createTable(table('users'), {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: sequelize.literal('gen_random_uuid()') },
    name: { type: DataTypes.STRING(120), allowNull: false },
    email: { type: DataTypes.STRING(254), allowNull: false },
    password_hash: { type: DataTypes.STRING(100), allowNull: false },
    role: { type: DataTypes.STRING(16), allowNull: false },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    last_login_at: { type: DataTypes.DATE, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal('now()') },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal('now()') },
  });
  await qi.addConstraint(table('users'), { type: 'unique', name: 'users_email_key', fields: ['email'] });
  await addInCheck(qi, 'users', 'role', ROLES);
};

export const down: Migration = async ({ context: { queryInterface: qi } }) => {
  await qi.dropTable(table('users'));
};
