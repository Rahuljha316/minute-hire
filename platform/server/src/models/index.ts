import { sequelize } from '../config/database.js';
import { ActivityLog } from './ActivityLog.js';
import { Conversation } from './Conversation.js';
import { Message } from './Message.js';
import { User } from './User.js';

// Models are only initialised and associated here. Tables come from migrations; never sync().
User.initModel(sequelize);
Conversation.initModel(sequelize);
Message.initModel(sequelize);
ActivityLog.initModel(sequelize);

// PLAN.md §4.5
User.hasMany(Conversation, { foreignKey: 'userId', as: 'conversations', onDelete: 'CASCADE' });
Conversation.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Conversation.hasMany(Message, { foreignKey: 'conversationId', as: 'messages', onDelete: 'CASCADE' });
Message.belongsTo(Conversation, { foreignKey: 'conversationId', as: 'conversation' });
User.hasMany(ActivityLog, { foreignKey: 'userId', as: 'activityLogs', onDelete: 'SET NULL' });
ActivityLog.belongsTo(User, { foreignKey: 'userId', as: 'user' });
ActivityLog.belongsTo(Conversation, { foreignKey: 'conversationId', as: 'conversation', onDelete: 'SET NULL' });

export const allModels = [User, Conversation, Message, ActivityLog] as const;
export { ActivityLog, Conversation, Message, User };
