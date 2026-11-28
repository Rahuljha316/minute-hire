export type Role = 'ADMIN' | 'TEACHER' | 'STUDENT';
export type InputMode = 'VOICE' | 'TEXT';
export type Action = 'LOGIN' | 'LOGIN_FAILED' | 'LOGOUT' | 'AI_INTERACTION' | 'AI_ERROR' | 'ACCESS_DENIED';
export type LogStatus = 'SUCCESS' | 'FAILURE';

export const ROLES: Role[] = ['ADMIN', 'TEACHER', 'STUDENT'];
export const ACTIONS: Action[] = ['LOGIN', 'LOGIN_FAILED', 'LOGOUT', 'AI_INTERACTION', 'AI_ERROR', 'ACCESS_DENIED'];
export const STATUSES: LogStatus[] = ['SUCCESS', 'FAILURE'];

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: User;
}

export interface MeResponse {
  user: User;
  permissions: string[];
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  roleContext: 'TEACHER' | 'STUDENT';
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  sender: 'USER' | 'ASSISTANT';
  content: string;
  inputMode: InputMode;
  createdAt: string;
}

export interface ConversationDetail extends Conversation {
  messages: Message[];
}

export interface SendMessageResponse {
  reply: string;
  message: Message;
  conversationId: string;
}

export interface LogUser {
  id: string;
  name: string;
  email: string;
}

export interface ActivityLog {
  id: string;
  userId: string | null;
  userRole: Role | null;
  action: Action;
  conversationId: string | null;
  status: LogStatus;
  statusCode: number | null;
  latencyMs: number | null;
  model: string | null;
  tokensUsed: number | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  user: LogUser | null;
}

export interface ActivityLogDetail extends ActivityLog {
  requestPayload: Record<string, unknown> | null;
  responsePayload: Record<string, unknown> | null;
  conversation: { id: string; title: string } | null;
}

export interface Paged<T> {
  data: T[];
  pagination: Pagination;
}
