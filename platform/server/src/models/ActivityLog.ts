import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { ACTIONS, list, ROLES, SCHEMA, STATUSES, type Action, type Role, type Status } from '../db/constants.js';
import type { Conversation } from './Conversation.js';
import type { User } from './User.js';

export class ActivityLog extends Model<InferAttributes<ActivityLog>, InferCreationAttributes<ActivityLog>> {
  declare id: CreationOptional<string>;
  declare userId: ForeignKey<User['id']> | null;
  declare userRole: CreationOptional<Role | null>;
  declare action: Action;
  declare conversationId: ForeignKey<Conversation['id']> | null;
  declare requestPayload: CreationOptional<Record<string, unknown> | null>;
  declare responsePayload: CreationOptional<Record<string, unknown> | null>;
  declare status: Status;
  declare statusCode: CreationOptional<number | null>;
  declare latencyMs: CreationOptional<number | null>;
  declare model: CreationOptional<string | null>;
  declare tokensUsed: CreationOptional<number | null>;
  declare ipAddress: CreationOptional<string | null>;
  declare userAgent: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize) {
    ActivityLog.init(
      {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        userRole: { type: DataTypes.STRING(16), allowNull: true, validate: { isIn: list(ROLES) } },
        action: { type: DataTypes.STRING(32), allowNull: false, validate: { isIn: list(ACTIONS) } },
        requestPayload: { type: DataTypes.JSONB, allowNull: true },
        responsePayload: { type: DataTypes.JSONB, allowNull: true },
        status: { type: DataTypes.STRING(16), allowNull: false, validate: { isIn: list(STATUSES) } },
        statusCode: { type: DataTypes.INTEGER, allowNull: true },
        latencyMs: { type: DataTypes.INTEGER, allowNull: true },
        model: { type: DataTypes.STRING(100), allowNull: true },
        tokensUsed: { type: DataTypes.INTEGER, allowNull: true },
        ipAddress: { type: DataTypes.STRING(64), allowNull: true },
        userAgent: { type: DataTypes.STRING(512), allowNull: true },
        createdAt: DataTypes.DATE,
      },
      {
        sequelize,
        tableName: 'activity_logs',
        schema: SCHEMA,
        underscored: true,
        modelName: 'ActivityLog',
        updatedAt: false,
      },
    );
  }
}
