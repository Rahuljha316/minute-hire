import { randomUUID } from 'node:crypto';
import { QueryTypes } from 'sequelize';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { sequelize } from '../src/config/database.js';
import type { Role } from '../src/db/constants.js';
import { bootstrapUmzug } from '../src/db/umzug.js';
import { ActivityLog, Conversation, User } from '../src/models/index.js';
import {
  activityLogService,
  isSecretKey,
  MAX_TEXT_LENGTH,
  REDACTED,
  sanitize,
} from '../src/modules/activity/activityLog.service.js';
import { hasPermission, permissionsFor } from '../src/rbac/permissions.js';

const app = createApp();

const PASSWORDS: Record<Role, () => string> = {
  ADMIN: () => process.env.SEED_ADMIN_PASSWORD!,
  TEACHER: () => process.env.SEED_TEACHER_PASSWORD!,
  STUDENT: () => process.env.SEED_STUDENT_PASSWORD!,
};
const EMAILS: Record<Role, string> = {
  ADMIN: 'admin@minutehire.dev',
  TEACHER: 'teacher@minutehire.dev',
  STUDENT: 'student@minutehire.dev',
};

const tokens = {} as Record<Role, string>;
const users = {} as Record<Role, User>;

const login = (role: Role) =>
  request(app).post('/api/v1/auth/login').set('User-Agent', 'vitest').send({ email: EMAILS[role], password: PASSWORDS[role]() });

const asRole = (role: Role | null, method: 'get' | 'post', path: string) => {
  const req = request(app)[method](path).set('User-Agent', 'vitest');
  return role ? req.set('Authorization', `Bearer ${tokens[role]}`) : req;
};

const expectErrorFormat = (body: any, code: string) => {
  expect(body).toEqual({
    error: expect.objectContaining({ code, message: expect.any(String), requestId: expect.any(String) }),
  });
};

/** Inserts log rows with a fixed created_at (test-only SQL on the local test database). */
const insertLogsAt = async (dates: string[], extra: Partial<Parameters<typeof ActivityLog.create>[0]> = {}) => {
  const rows = [];
  for (const date of dates) {
    const row = await ActivityLog.create({ action: 'LOGIN', status: 'SUCCESS', statusCode: 200, userId: null, conversationId: null, ...extra });
    await sequelize.query('UPDATE minutehire.activity_logs SET created_at = :date WHERE id = :id', {
      replacements: { date, id: row.id },
    });
    rows.push(row);
  }
  return rows;
};

const getLogs = (query: string) => asRole('ADMIN', 'get', `/api/v1/admin/logs${query}`);

beforeAll(async () => {
  const { migrator, seeder } = await bootstrapUmzug();
  await migrator.up();
  await seeder.up();
  for (const role of ['ADMIN', 'TEACHER', 'STUDENT'] as const) {
    const res = await login(role);
    expect(res.status).toBe(200);
    tokens[role] = res.body.accessToken;
    users[role] = (await User.findOne({ where: { email: EMAILS[role] } }))!;
  }
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await sequelize.close();
});

describe('permission map', () => {
  it('matches PLAN.md §5', () => {
    expect(permissionsFor('ADMIN')).toEqual(['logs:read:all', 'users:read']);
    expect(permissionsFor('TEACHER')).toEqual(['ai:converse', 'conversations:read:own']);
    expect(permissionsFor('STUDENT')).toEqual(['ai:converse', 'conversations:read:own']);
    expect(hasPermission('ADMIN', 'logs:read:all')).toBe(true);
    expect(hasPermission('ADMIN', 'ai:converse')).toBe(false);
    expect(hasPermission('STUDENT', 'logs:read:all')).toBe(false);
    expect(hasPermission('TEACHER', 'conversations:read:own')).toBe(true);
  });
});

/**
 * RBAC matrix. Each route lists the roles allowed and the status they get; every other role
 * must get 403 plus an ACCESS_DENIED row, and no token must get 401.
 */
interface MatrixRoute {
  method: 'get' | 'post';
  path: string;
  allowed: Partial<Record<Role, number>>;
}

const ADMIN_ROUTES: MatrixRoute[] = [
  { method: 'get', path: '/api/v1/admin/logs', allowed: { ADMIN: 200 } },
  { method: 'get', path: '/api/v1/admin/logs?action=LOGIN&page=1&limit=5', allowed: { ADMIN: 200 } },
  { method: 'get', path: `/api/v1/admin/logs/${randomUUID()}`, allowed: { ADMIN: 404 } },
  { method: 'get', path: '/api/v1/admin/stats', allowed: { ADMIN: 200 } },
];

// Teacher/Student routes: ADMIN must get 403 + ACCESS_DENIED. The allowed statuses show the
// request got past authorize: 404 for an unknown conversation, 400 for a messages call with no
// body (so the AI provider is never reached here).
const TEACHER_STUDENT_ROUTES: MatrixRoute[] = [
  { method: 'post', path: '/api/v1/ai/conversations', allowed: { TEACHER: 201, STUDENT: 201 } },
  { method: 'get', path: '/api/v1/ai/conversations', allowed: { TEACHER: 200, STUDENT: 200 } },
  { method: 'get', path: `/api/v1/ai/conversations/${randomUUID()}`, allowed: { TEACHER: 404, STUDENT: 404 } },
  { method: 'post', path: `/api/v1/ai/conversations/${randomUUID()}/messages`, allowed: { TEACHER: 400, STUDENT: 400 } },
];

const RBAC_MATRIX = [...ADMIN_ROUTES, ...TEACHER_STUDENT_ROUTES];
const MATRIX_CASES = RBAC_MATRIX.flatMap((route) =>
  (['ADMIN', 'TEACHER', 'STUDENT'] as const).map((role) => ({ ...route, role, expected: route.allowed[role] ?? 403 })),
);

describe('RBAC matrix', () => {
  it.each(MATRIX_CASES)('$role $method $path → $expected', async ({ role, method, path, expected }) => {
    const before = await ActivityLog.count({ where: { action: 'ACCESS_DENIED', userId: users[role].id } });
    const res = await asRole(role, method, path);
    expect(res.status).toBe(expected);

    const after = await ActivityLog.count({ where: { action: 'ACCESS_DENIED', userId: users[role].id } });
    if (expected === 403) {
      expectErrorFormat(res.body, 'FORBIDDEN');
      expect(after).toBe(before + 1);
      const row = await ActivityLog.findOne({
        where: { action: 'ACCESS_DENIED', userId: users[role].id },
        order: [['createdAt', 'DESC']],
      });
      expect(row).toMatchObject({ userRole: role, status: 'FAILURE', statusCode: 403, userAgent: 'vitest' });
      expect(row!.requestPayload).toMatchObject({ method: method.toUpperCase(), path, missingPermission: expect.any(String) });
      expect(row!.latencyMs).toEqual(expect.any(Number));
    } else {
      expect(after).toBe(before);
    }
  });

  it.each(RBAC_MATRIX)('no token $method $path → 401', async ({ method, path }) => {
    const res = await asRole(null, method, path);
    expect(res.status).toBe(401);
    expectErrorFormat(res.body, 'UNAUTHORIZED');
  });

  it('the Admin can find a Student ACCESS_DENIED entry and read its details', async () => {
    expect((await asRole('STUDENT', 'get', '/api/v1/admin/logs')).status).toBe(403);

    const list = await getLogs(`?action=ACCESS_DENIED&userId=${users.STUDENT.id}&limit=1`);
    expect(list.status).toBe(200);
    const [entry] = list.body.data;
    expect(entry).toMatchObject({
      action: 'ACCESS_DENIED',
      userRole: 'STUDENT',
      statusCode: 403,
      user: { id: users.STUDENT.id, name: expect.any(String), email: EMAILS.STUDENT },
    });
    expect(entry.requestPayload).toBeUndefined(); // payloads only in the detail view

    const detail = await getLogs(`/${entry.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.requestPayload).toMatchObject({
      method: 'GET',
      path: '/api/v1/admin/logs',
      missingPermission: 'logs:read:all',
    });
  });
});

describe('GET /api/v1/admin/logs', () => {
  it('returns { data, pagination } sorted by createdAt DESC with the user (never password_hash)', async () => {
    const res = await getLogs('?limit=50');
    expect(res.status).toBe(200);
    expect(res.body.pagination).toMatchObject({ page: 1, limit: 50, total: expect.any(Number), totalPages: expect.any(Number) });
    const times = res.body.data.map((r: any) => Date.parse(r.createdAt));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(res.text).not.toMatch(/password_?hash|\$2[aby]\$/i);
    const withUser = res.body.data.find((r: any) => r.user);
    expect(Object.keys(withUser.user).sort()).toEqual(['email', 'id', 'name']);
  });

  it('defaults to page 1, limit 20', async () => {
    const res = await getLogs('');
    expect(res.body.pagination).toMatchObject({ page: 1, limit: 20 });
    expect(res.body.data.length).toBeLessThanOrEqual(20);
  });

  it('filters by role', async () => {
    const res = await getLogs('?role=TEACHER&limit=100');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.every((r: any) => r.userRole === 'TEACHER')).toBe(true);
  });

  it('filters by action and status', async () => {
    await request(app).post('/api/v1/auth/login').send({ email: EMAILS.STUDENT, password: 'not-the-password' });
    const res = await getLogs('?action=LOGIN_FAILED&status=FAILURE&limit=100');
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.every((r: any) => r.action === 'LOGIN_FAILED' && r.status === 'FAILURE')).toBe(true);

    const none = await getLogs('?action=LOGIN_FAILED&status=SUCCESS');
    expect(none.body.pagination.total).toBe(0);
  });

  it('filters by date range (a date-only `to` includes that whole day)', async () => {
    await insertLogsAt(['2001-01-01T00:00:00Z', '2001-01-31T18:00:00Z', '2001-02-01T00:00:01Z', '2000-12-31T23:59:59Z']);

    const jan = await getLogs('?from=2001-01-01&to=2001-01-31');
    expect(jan.status).toBe(200);
    expect(jan.body.pagination.total).toBe(2);
    expect(jan.body.data.map((r: any) => r.createdAt)).toEqual(['2001-01-31T18:00:00.000Z', '2001-01-01T00:00:00.000Z']);

    const fromOnly = await getLogs('?from=2001-01-31T12:00:00Z&to=2001-12-31');
    expect(fromOnly.body.pagination.total).toBe(2);

    const toOnly = await getLogs('?to=2000-12-31T23:59:59Z');
    expect(toOnly.body.data.some((r: any) => r.createdAt === '2000-12-31T23:59:59.000Z')).toBe(true);
  });

  it('paginates', async () => {
    const dates = Array.from({ length: 25 }, (_, i) => `2002-03-${String(i + 1).padStart(2, '0')}T12:00:00Z`);
    await insertLogsAt(dates);
    const range = '&from=2002-03-01&to=2002-03-31';

    const p1 = await getLogs(`?limit=10&page=1${range}`);
    const p3 = await getLogs(`?limit=10&page=3${range}`);
    const p4 = await getLogs(`?limit=10&page=4${range}`);
    expect(p1.body.pagination).toEqual({ page: 1, limit: 10, total: 25, totalPages: 3 });
    expect(p1.body.data).toHaveLength(10);
    expect(p1.body.data[0].createdAt).toBe('2002-03-25T12:00:00.000Z');
    expect(p3.body.data).toHaveLength(5);
    expect(p3.body.data.at(-1).createdAt).toBe('2002-03-01T12:00:00.000Z');
    expect(p4.body.data).toHaveLength(0);

    const all = new Set<string>();
    for (const page of [1, 2, 3]) {
      for (const row of (await getLogs(`?limit=10&page=${page}${range}`)).body.data) all.add(row.id);
    }
    expect(all.size).toBe(25);
  });

  it.each([
    '?limit=101',
    '?limit=0',
    '?page=0',
    '?page=abc',
    '?role=SUPERUSER',
    '?action=HACK',
    '?status=MAYBE',
    '?userId=not-a-uuid',
    '?from=yesterday',
    '?from=2001-02-01&to=2001-01-01',
  ])('rejects %s with 400 VALIDATION_ERROR', async (query) => {
    const res = await getLogs(query);
    expect(res.status).toBe(400);
    expectErrorFormat(res.body, 'VALIDATION_ERROR');
  });
});

describe('GET /api/v1/admin/logs/:id', () => {
  it('returns the full log with payloads, the user and the conversation title', async () => {
    const conversation = await Conversation.create({ userId: users.TEACHER.id, title: 'Fractions warm-up', roleContext: 'TEACHER' });
    const log = await ActivityLog.create({
      action: 'AI_INTERACTION',
      status: 'SUCCESS',
      statusCode: 200,
      userId: users.TEACHER.id,
      userRole: 'TEACHER',
      conversationId: conversation.id,
      requestPayload: { text: 'hello' },
      responsePayload: { reply: 'hi there' },
      model: 'gemini-test',
      tokensUsed: 42,
    });

    const res = await getLogs(`/${log.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: log.id,
      action: 'AI_INTERACTION',
      requestPayload: { text: 'hello' },
      responsePayload: { reply: 'hi there' },
      model: 'gemini-test',
      tokensUsed: 42,
      user: { id: users.TEACHER.id, email: EMAILS.TEACHER },
      conversation: { id: conversation.id, title: 'Fractions warm-up' },
    });
    expect(res.text).not.toMatch(/password_?hash|\$2[aby]\$/i);
  });

  it('returns conversation: null when there is none', async () => {
    const [row] = await insertLogsAt(['2003-01-01T00:00:00Z']);
    const res = await getLogs(`/${row.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ conversation: null, user: null });
  });

  it('unknown id → 404', async () => {
    const res = await getLogs(`/${randomUUID()}`);
    expect(res.status).toBe(404);
    expectErrorFormat(res.body, 'NOT_FOUND');
  });

  it('malformed id → 400', async () => {
    const res = await getLogs('/not-a-uuid');
    expect(res.status).toBe(400);
    expectErrorFormat(res.body, 'VALIDATION_ERROR');
  });
});

describe('redaction', () => {
  it('no stored log contains a password or an access token after logins', async () => {
    const fresh = await login('ADMIN');
    const token = fresh.body.accessToken as string;
    await request(app).post('/api/v1/auth/login').send({ email: EMAILS.TEACHER, password: 'wrong-but-secret-pw' });
    await asRole('STUDENT', 'get', '/api/v1/admin/logs');

    const rows = await sequelize.query<{ row: string }>('SELECT row_to_json(a)::text AS row FROM minutehire.activity_logs a', {
      type: QueryTypes.SELECT,
    });
    const dump = rows.map((r) => r.row).join('\n');
    expect(dump).toContain(REDACTED); // login payloads were recorded, with the password replaced
    for (const secret of [PASSWORDS.ADMIN(), PASSWORDS.TEACHER(), PASSWORDS.STUDENT(), 'wrong-but-secret-pw', token, ...Object.values(tokens)]) {
      expect(dump).not.toContain(secret);
    }

    const lastLogin = await ActivityLog.findOne({ where: { action: 'LOGIN', userId: users.ADMIN.id }, order: [['createdAt', 'DESC']] });
    expect(lastLogin!.requestPayload).toEqual({ email: EMAILS.ADMIN, password: REDACTED });
  });

  it('sanitize() redacts secret keys at any depth, JWT-looking strings, and truncates long text', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlLXNpZ25hdHVyZQ';
    const input = {
      email: 'a@b.c',
      password: 'p',
      accessToken: 'x',
      refresh_token: 'y',
      headers: { Authorization: `Bearer ${jwt}`, 'x-api-key': 'k', cookie: 'c', 'content-type': 'json' },
      nested: [{ clientSecret: 's', note: `Bearer ${jwt}` }],
      tokensUsed: 12,
      text: 'a'.repeat(MAX_TEXT_LENGTH + 500),
    };
    const out = sanitize(input) as any;
    expect(out).toMatchObject({
      email: 'a@b.c',
      password: REDACTED,
      accessToken: REDACTED,
      refresh_token: REDACTED,
      headers: { Authorization: REDACTED, 'x-api-key': REDACTED, cookie: REDACTED, 'content-type': 'json' },
      nested: [{ clientSecret: REDACTED, note: REDACTED }],
      tokensUsed: 12,
    });
    expect(out.text.length).toBeLessThan(MAX_TEXT_LENGTH + 50);
    expect(out.text).toMatch(/truncated 500 chars/);
    expect(input.password).toBe('p'); // input not mutated
    expect(isSecretKey('tokensUsed')).toBe(false);
    expect(isSecretKey('JWT_SECRET')).toBe(true);
  });
});

describe('a failed log write never breaks the request', () => {
  it('login still succeeds when the log service throws', async () => {
    const persist = vi.spyOn(activityLogService, 'persist').mockRejectedValue(new Error('db down'));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await login('TEACHER');
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(persist).toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('failed to write LOGIN log'), 'db down');
  });

  it('a denied request still gets 403 (not 500) when ACCESS_DENIED cannot be written', async () => {
    vi.spyOn(ActivityLog, 'create').mockRejectedValue(new Error('db down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const denied = await asRole('STUDENT', 'get', '/api/v1/admin/logs');
    expect(denied.status).toBe(403);
    expectErrorFormat(denied.body, 'FORBIDDEN');

    const logout = await asRole('TEACHER', 'post', '/api/v1/auth/logout');
    expect(logout.status).toBe(200);
  });
});

describe('Swagger', () => {
  it('documents the admin log endpoints', async () => {
    const spec = (await request(app).get('/swagger.json')).body;
    const list = spec.paths['/api/v1/admin/logs'].get;
    const detail = spec.paths['/api/v1/admin/logs/{id}'].get;
    expect(list.security).toEqual([{ bearerAuth: [] }]);
    expect(list.parameters.map((p: any) => p.name)).toEqual(['role', 'userId', 'action', 'status', 'from', 'to', 'page', 'limit']);
    expect(Object.keys(list.responses)).toEqual(expect.arrayContaining(['200', '400', '401', '403']));
    expect(Object.keys(detail.responses)).toEqual(expect.arrayContaining(['200', '400', '401', '403', '404']));
  });
});
