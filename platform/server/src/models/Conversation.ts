import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { list, ROLE_CONTEXTS, SCHEMA, type RoleContext } from '../db/constants.js';
import type { User } from './User.js';

export class Conversation extends Model<
  InferAttributes<Conversation>,
  InferCreationAttributes<Conversation>
> {
  declare id: CreationOptional<string>;
  declare userId: ForeignKey<User['id']>;
  declare title: string;
  declare roleContext: RoleContext;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize) {
    Conversation.init(
      {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        title: { type: DataTypes.STRING(200), allowNull: false, validate: { notEmpty: true } },
        roleContext: { type: DataTypes.STRING(16), allowNull: false, validate: { isIn: list(ROLE_CONTEXTS) } },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
      },
      { sequelize, tableName: 'conversations', schema: SCHEMA, underscored: true, modelName: 'Conversation' },
    );
  }
}
