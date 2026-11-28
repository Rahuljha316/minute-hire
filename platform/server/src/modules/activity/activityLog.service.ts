import type { Request } from 'express';
import type { InferCreationAttributes, Transaction } from 'sequelize';
import { sequelize } from '../../config/database.js';
import type { Action, Role, Status } from '../../db/constants.js';
import { ActivityLog } from '../../models/index.js';

export interface LogEntry {
  action: Action;
  status: Status;
  statusCode: number;
  /** Defaults to req.user. Pass null explicitly for anonymous entries. */
  userId?: string | null;
  userRole?: Role | null;
  conversationId?: string | null;
  requestPayload?: unknown;
  responsePayload?: unknown;
  /** Defaults to the time since the request started. */
  latencyMs?: number | null;
  model?: string | null;
  tokensUsed?: number | null;
}

export type LogRow = Omit<InferCreationAttributes<ActivityLog>, 'id' | 'createdAt'>;

export const REDACTED = '[REDACTED]';
/** Longest string kept in a payload; longer ones are cut and marked. */
export const MAX_TEXT_LENGTH = 4096;
const MAX_DEPTH = 8;
const MAX_ARRAY_ITEMS = 100;

// Keys are compared lower-cased with "-" and "_" removed, so x-api-key, api_key and apiKey all match.
const SECRET_KEY_PARTS = ['password', 'passwd', 'secret', 'authorization', 'cookie', 'apikey', 'privatekey', 'credential'];
const JWT_LIKE = /^(bearer\s+)?[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}$/i;

export function isSecretKey(key: string): boolean {
  const k = key.toLowerCase().replace(/[-_]/g, '');
  return k.endsWith('token') || k === 'jwt' || SECRET_KEY_PARTS.some((part) => k.includes(part));
}

export function truncate(text: string, max = MAX_TEXT_LENGTH): string {
  return text.length <= max ? text : `${text.slice(0, max)}…[truncated ${text.length - max} chars]`;
}

/**
 * Returns a JSON-safe copy with secrets replaced by [REDACTED] (by key name, plus any string
 * that looks like a JWT) and long strings truncated. Never mutates the input.
 */
export function sanitize(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return JWT_LIKE.test(value.trim()) ? REDACTED : truncate(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (depth >= MAX_DEPTH) return '[max depth]';
  if (Array.isArray(value)) {
    const items = value.slice(0, MAX_ARRAY_ITEMS).map((v) => sanitize(v, depth + 1));
    if (value.length > MAX_ARRAY_ITEMS) items.push(`…[${value.length - MAX_ARRAY_ITEMS} more items]`);
    return items;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined || typeof v === 'function') continue;
      out[key] = isSecretKey(key) ? REDACTED : sanitize(v, depth + 1);
    }
    return out;
  }
  return null;
}

function toPayload(value: unknown): Record<string, unknown> | null {
  const clean = sanitize(value);
  if (clean === null) return null;
  return typeof clean === 'object' && !Array.isArray(clean) ? (clean as Record<string, unknown>) : { value: clean };
}

function buildRow(req: Request, entry: LogEntry): LogRow {
  const user = req.user;
  return {
    action: entry.action,
    status: entry.status,
    statusCode: entry.statusCode,
    userId: entry.userId !== undefined ? entry.userId : (user?.id ?? null),
    userRole: entry.userRole !== undefined ? entry.userRole : (user?.role ?? null),
    conversationId: entry.conversationId ?? null,
    requestPayload: toPayload(entry.requestPayload),
    responsePayload: toPayload(entry.responsePayload),
    latencyMs: entry.latencyMs ?? (req.startedAt ? Math.max(0, Math.round(Date.now() - req.startedAt)) : null),
    model: entry.model?.slice(0, 100) ?? null,
    tokensUsed: entry.tokensUsed ?? null,
    ipAddress: req.ip?.slice(0, 64) ?? null,
    userAgent: req.get('user-agent')?.slice(0, 512) ?? null,
  };
}

/**
 * The activity-log service used by every module (auth, RBAC, AI, admin).
 * record() never throws: a failed write is reported to the console and the request carries on.
 */
export const activityLogService = {
  /** Persists one row. Separate from record() so tests can make the write fail. */
  async persist(row: LogRow, transaction?: Transaction): Promise<void> {
    await ActivityLog.create(row, { transaction });
  },

  /**
   * With a transaction, the row is written inside a savepoint, so a failed log write is
   * rolled back on its own and the caller's transaction can still commit.
   */
  async record(req: Request, entry: LogEntry, transaction?: Transaction): Promise<void> {
    try {
      const row = buildRow(req, entry);
      if (transaction) {
        await sequelize.transaction({ transaction }, (savepoint) => activityLogService.persist(row, savepoint));
      } else {
        await activityLogService.persist(row);
      }
    } catch (err) {
      console.error(`[activity] ${req.id} failed to write ${entry.action} log:`, (err as Error)?.message ?? err);
    }
  },
};
