import { DataTypes } from 'sequelize';
import { ACTIONS, ROLES, STATUSES } from '../constants.js';
import { addInCheck, table, type Migration } from './_types.js';

export const up: Migration = async ({ context: { queryInterface: qi, sequelize } }) => {
  await qi.createTable(table('activity_logs'), {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: sequelize.literal('gen_random_uuid()') },
    user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: table('users'), key: 'id' },
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE',
    },
    // Copied from the user at write time, so history stays correct if the role changes later.
    user_role: { type: DataTypes.STRING(16), allowNull: true },
    action: { type: DataTypes.STRING(32), allowNull: false },
    conversation_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: table('conversations'), key: 'id' },
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE',
    },
    request_payload: { type: DataTypes.JSONB, allowNull: true },
    response_payload: { type: DataTypes.JSONB, allowNull: true },
    status: { type: DataTypes.STRING(16), allowNull: false },
    status_code: { type: DataTypes.INTEGER, allowNull: true },
    latency_ms: { type: DataTypes.INTEGER, allowNull: true },
    model: { type: DataTypes.STRING(100), allowNull: true },
    tokens_used: { type: DataTypes.INTEGER, allowNull: true },
    ip_address: { type: DataTypes.STRING(64), allowNull: true },
    user_agent: { type: DataTypes.STRING(512), allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal('now()') },
  });
  await addInCheck(qi, 'activity_logs', 'user_role', ROLES);
  await addInCheck(qi, 'activity_logs', 'action', ACTIONS);
  await addInCheck(qi, 'activity_logs', 'status', STATUSES);

  const t = table('activity_logs');
  await qi.addIndex(t, { name: 'activity_logs_created_at_idx', fields: [{ name: 'created_at', order: 'DESC' }] });
  await qi.addIndex(t, ['user_role'], { name: 'activity_logs_user_role_idx' });
  await qi.addIndex(t, ['user_id'], { name: 'activity_logs_user_id_idx' });
  await qi.addIndex(t, ['action'], { name: 'activity_logs_action_idx' });
};

export const down: Migration = async ({ context: { queryInterface: qi } }) => {
  await qi.dropTable(table('activity_logs'));
};
