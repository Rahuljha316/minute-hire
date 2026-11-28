import { DataTypes } from 'sequelize';
import { INPUT_MODES, SENDERS } from '../constants.js';
import { addInCheck, table, type Migration } from './_types.js';

export const up: Migration = async ({ context: { queryInterface: qi, sequelize } }) => {
  await qi.createTable(table('messages'), {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: sequelize.literal('gen_random_uuid()') },
    conversation_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: table('conversations'), key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    sender: { type: DataTypes.STRING(16), allowNull: false },
    content: { type: DataTypes.TEXT, allowNull: false },
    input_mode: { type: DataTypes.STRING(16), allowNull: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal('now()') },
  });
  await addInCheck(qi, 'messages', 'sender', SENDERS);
  await addInCheck(qi, 'messages', 'input_mode', INPUT_MODES);
  await qi.addIndex(table('messages'), ['conversation_id', 'created_at'], {
    name: 'messages_conversation_id_created_at_idx',
  });
};

export const down: Migration = async ({ context: { queryInterface: qi } }) => {
  await qi.dropTable(table('messages'));
};
