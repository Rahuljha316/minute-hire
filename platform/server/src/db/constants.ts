/** PLAN.md §4.1: every MinuteHire object lives in this schema. */
export const SCHEMA = 'minutehire';

export const ROLES = ['ADMIN', 'TEACHER', 'STUDENT'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_CONTEXTS = ['TEACHER', 'STUDENT'] as const;
export type RoleContext = (typeof ROLE_CONTEXTS)[number];

export const SENDERS = ['USER', 'ASSISTANT'] as const;
export type Sender = (typeof SENDERS)[number];

export const INPUT_MODES = ['VOICE', 'TEXT'] as const;
export type InputMode = (typeof INPUT_MODES)[number];

export const ACTIONS = [
  'LOGIN',
  'LOGIN_FAILED',
  'LOGOUT',
  'AI_INTERACTION',
  'AI_ERROR',
  'ACCESS_DENIED',
] as const;
export type Action = (typeof ACTIONS)[number];

export const STATUSES = ['SUCCESS', 'FAILURE'] as const;
export type Status = (typeof STATUSES)[number];

/** The tables that must exist in SCHEMA, and only there (PLAN.md §4.3). */
export const EXPECTED_TABLES = [
  'users',
  'conversations',
  'messages',
  'activity_logs',
  'SequelizeMeta',
  'SequelizeData',
] as const;

/** For Sequelize `isIn` validators, which want a mutable string[]. */
export const list = (values: readonly string[]) => [values as string[]];
