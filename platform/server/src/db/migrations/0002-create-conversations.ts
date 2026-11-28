import { DataTypes } from 'sequelize';
import { ROLE_CONTEXTS } from '../constants.js';
import { addInCheck, table, type Migration } from './_types.js';

export const up: Migration = async ({ context: { queryInterface: qi, sequelize } }) => {
  await qi.createTable(table('conversations'), {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: sequelize.literal('gen_random_uuid()') },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: table('users'), key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    title: { type: DataTypes.STRING(200), allowNull: false },
    role_context: { type: DataTypes.STRING(16), allowNull: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal('now()') },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal('now()') },
  });
  await addInCheck(qi, 'conversations', 'role_context', ROLE_CONTEXTS);
  await qi.addIndex(table('conversations'), ['user_id', 'updated_at'], {
    name: 'conversations_user_id_updated_at_idx',
  });
};

export const down: Migration = async ({ context: { queryInterface: qi } }) => {
  await qi.dropTable(table('conversations'));
};
