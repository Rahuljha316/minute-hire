import type { Role } from '../db/constants.js';

/**
 * PLAN.md §5 permission matrix: the single source of truth for what each role may do.
 * Routes check permissions (authorize('logs:read:all')), never role names.
 */
export const PERMISSIONS_BY_ROLE = {
  ADMIN: ['logs:read:all', 'users:read'],
  TEACHER: ['ai:converse', 'conversations:read:own'],
  STUDENT: ['ai:converse', 'conversations:read:own'],
} as const satisfies Record<Role, readonly string[]>;

export type Permission = (typeof PERMISSIONS_BY_ROLE)[Role][number];

export const ALL_PERMISSIONS: readonly Permission[] = [
  ...new Set(Object.values(PERMISSIONS_BY_ROLE).flat()),
] as Permission[];

export function permissionsFor(role: Role): Permission[] {
  return [...(PERMISSIONS_BY_ROLE[role] ?? [])];
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return (PERMISSIONS_BY_ROLE[role] as readonly Permission[] | undefined)?.includes(permission) ?? false;
}
