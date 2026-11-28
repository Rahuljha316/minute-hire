import type { Action, ActivityLog, Role } from '../../api/types';

export const ACTION_LABEL: Record<Action, string> = {
  LOGIN: 'Login',
  LOGIN_FAILED: 'Login failed',
  LOGOUT: 'Logout',
  AI_INTERACTION: 'AI interaction',
  AI_ERROR: 'AI error',
  ACCESS_DENIED: 'Access denied',
};

export const ROLE_LABEL: Record<Role, string> = { ADMIN: 'Admin', TEACHER: 'Teacher', STUDENT: 'Student' };

/** A one-line description for the table (the list endpoint has no payloads). */
export function summarize(log: ActivityLog): string {
  switch (log.action) {
    case 'LOGIN':
      return 'Signed in';
    case 'LOGIN_FAILED':
      return log.user ? 'Wrong password' : 'Unknown email or wrong password';
    case 'LOGOUT':
      return 'Signed out';
    case 'AI_INTERACTION':
      return `AI replied${log.model ? ` (${log.model})` : ''}`;
    case 'AI_ERROR':
      return `AI call failed${log.statusCode ? ` (HTTP ${log.statusCode})` : ''}`;
    case 'ACCESS_DENIED':
      return 'Blocked by RBAC';
  }
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString([], { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatLatency(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—';
  return ms >= 1000 ? `${(ms / 1000).toFixed(ms >= 10000 ? 0 : 1)} s` : `${ms} ms`;
}

export function formatJson(value: unknown): string {
  if (value === null || value === undefined) return '—';
  return JSON.stringify(value, null, 2);
}
