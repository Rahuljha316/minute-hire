import type { Request } from 'express';
import type { Action, Role, Status } from '../../db/constants.js';
import { ActivityLog } from '../../models/index.js';

export interface LogEntry {
  action: Action;
  status: Status;
  statusCode: number;
  userId?: string | null;
  userRole?: Role | null;
  requestPayload?: Record<string, unknown> | null;
}

/**
 * Minimal activity-log writer (Stage 2.1: LOGIN, LOGIN_FAILED, LOGOUT).
 * Stage 2.2 expands this into the full logging service.
 * A logging failure is reported but never breaks the request that triggered it.
 */
export async function logActivity(req: Request, entry: LogEntry): Promise<void> {
  try {
    await ActivityLog.create({
      action: entry.action,
      status: entry.status,
      statusCode: entry.statusCode,
      userId: entry.userId ?? null,
      userRole: entry.userRole ?? null,
      conversationId: null,
      requestPayload: entry.requestPayload ?? null,
      ipAddress: req.ip ?? null,
      userAgent: req.get('user-agent')?.slice(0, 512) ?? null,
    });
  } catch (err) {
    console.error(`[activity] ${req.id} failed to write ${entry.action} log:`, (err as Error).message);
  }
}
