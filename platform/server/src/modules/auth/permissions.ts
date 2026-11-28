import type { Role } from '../../db/constants.js';

/** PLAN.md §5 permission matrix. Enforced by authorize() from Stage 2.2 on. */
export const PERMISSIONS = {
  'ai:converse': ['TEACHER', 'STUDENT'],
  'conversations:read:own': ['TEACHER', 'STUDENT'],
  'logs:read:all': ['ADMIN'],
  'users:read': ['ADMIN'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function permissionsFor(role: Role): Permission[] {
  return (Object.keys(PERMISSIONS) as Permission[]).filter((p) =>
    (PERMISSIONS[p] as readonly Role[]).includes(role),
  );
}
