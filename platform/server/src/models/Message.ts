import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { INPUT_MODES, list, SCHEMA, SENDERS, type InputMode, type Sender } from '../db/constants.js';
import type { Conversation } from './Conversation.js';

export class Message extends Model<InferAttributes<Message>, InferCreationAttributes<Message>> {
  declare id: CreationOptional<string>;
  declare conversationId: ForeignKey<Conversation['id']>;
  declare sender: Sender;
  declare content: string;
  declare inputMode: InputMode;
  declare createdAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize) {
    Message.init(
      {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        sender: { type: DataTypes.STRING(16), allowNull: false, validate: { isIn: list(SENDERS) } },
        content: { type: DataTypes.TEXT, allowNull: false },
        inputMode: { type: DataTypes.STRING(16), allowNull: false, validate: { isIn: list(INPUT_MODES) } },
        createdAt: DataTypes.DATE,
      },
      {
        sequelize,
        tableName: 'messages',
        schema: SCHEMA,
        underscored: true,
        modelName: 'Message',
        updatedAt: false,
      },
    );
  }
}
