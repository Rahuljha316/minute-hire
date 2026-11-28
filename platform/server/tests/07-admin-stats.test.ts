import { Op } from 'sequelize';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { sequelize } from '../src/config/database.js';
import { ACTIONS, type Role } from '../src/db/constants.js';
import { bootstrapUmzug } from '../src/db/umzug.js';
import { ActivityLog, User } from '../src/models/index.js';
import { startOfUtcDay } from '../src/modules/admin/adminStats.routes.js';

const app = createApp();
const EMAILS: Record<Role, string> = {
  ADMIN: 'admin@minutehire.dev',
  TEACHER: 'teacher@minutehire.dev',
  STUDENT: 'student@minutehire.dev',
};
const PASSWORDS: Record<Role, () => string> = {
  ADMIN: () => process.env.SEED_ADMIN_PASSWORD!,
  TEACHER: () => process.env.SEED_TEACHER_PASSWORD!,
  STUDENT: () => process.env.SEED_STUDENT_PASSWORD!,
};
const tokens = {} as Record<Role, string>;
let teacher: User;

const getStats = (role: Role | null = 'ADMIN') => {
  const req = request(app).get('/api/v1/admin/stats').set('User-Agent', 'vitest');
  return role ? req.set('Authorization', `Bearer ${tokens[role]}`) : req;
};

beforeAll(async () => {
  const { migrator, seeder } = await bootstrapUmzug();
  await migrator.up();
  await seeder.up();
  for (const role of ['ADMIN', 'TEACHER', 'STUDENT'] as const) {
    const res = await request(app).post('/api/v1/auth/login').send({ email: EMAILS[role], password: PASSWORDS[role]() });
    expect(res.status).toBe(200);
    tokens[role] = res.body.accessToken;
  }
  teacher = (await User.findOne({ where: { email: EMAILS.TEACHER } }))!;
});

afterAll(async () => {
  await sequelize.close();
});

describe('GET /api/v1/admin/stats', () => {
  it('returns every action and role key, with totals that match the table', async () => {
    const res = await getStats();
    expect(res.status).toBe(200);
    const { totals, ai, today } = res.body.data;

    expect(Object.keys(totals.byAction).sort()).toEqual([...ACTIONS].sort());
    expect(Object.keys(totals.byRole).sort()).toEqual(['ADMIN', 'STUDENT', 'TEACHER', 'UNKNOWN']);
    expect(Object.keys(today.byAction).sort()).toEqual([...ACTIONS].sort());

    expect(totals.all).toBe(await ActivityLog.count());
    for (const action of ACTIONS) expect(totals.byAction[action]).toBe(await ActivityLog.count({ where: { action } }));
    expect(totals.byRole.TEACHER).toBe(await ActivityLog.count({ where: { userRole: 'TEACHER' } }));
    expect(totals.byRole.UNKNOWN).toBe(await ActivityLog.count({ where: { userRole: null } }));
    const roleSum = Object.values(totals.byRole as Record<string, number>).reduce((a, b) => a + b, 0);
    expect(roleSum).toBe(totals.all);

    expect(ai.total).toBe(ai.success + ai.failure);
    expect(today.since).toBe(startOfUtcDay().toISOString());
    expect(today.all).toBe(await ActivityLog.count({ where: { createdAt: { [Op.gte]: startOfUtcDay() } } }));
    expect(res.body.data.generatedAt).toEqual(expect.any(String));
  });

  it('counts AI successes and failures, averages latency over successful calls only, and separates today', async () => {
    const before = (await getStats()).body.data;

    const base = { userId: teacher.id, userRole: 'TEACHER' as const, conversationId: null, statusCode: 201 };
    await ActivityLog.bulkCreate([
      { ...base, action: 'AI_INTERACTION', status: 'SUCCESS', latencyMs: 1000 },
      { ...base, action: 'AI_INTERACTION', status: 'SUCCESS', latencyMs: 3000 },
      { ...base, action: 'AI_ERROR', status: 'FAILURE', statusCode: 502, latencyMs: 15000 },
    ]);
    // One AI_INTERACTION from two days ago: counts in totals, not in today.
    const old = await ActivityLog.create({ ...base, action: 'AI_INTERACTION', status: 'SUCCESS', latencyMs: 2000 });
    await sequelize.query("UPDATE minutehire.activity_logs SET created_at = now() - interval '2 days' WHERE id = :id", {
      replacements: { id: old.id },
    });

    const after = (await getStats()).body.data;
    expect(after.totals.all - before.totals.all).toBe(4);
    expect(after.totals.byAction.AI_INTERACTION - before.totals.byAction.AI_INTERACTION).toBe(3);
    expect(after.totals.byAction.AI_ERROR - before.totals.byAction.AI_ERROR).toBe(1);
    expect(after.totals.byRole.TEACHER - before.totals.byRole.TEACHER).toBe(4);
    expect(after.ai.success - before.ai.success).toBe(3);
    expect(after.ai.failure - before.ai.failure).toBe(1);
    expect(after.today.aiInteractions - before.today.aiInteractions).toBe(2);
    expect(after.today.aiErrors - before.today.aiErrors).toBe(1);
    expect(after.today.all - before.today.all).toBe(3);
    expect(after.today.activeUsers).toBeGreaterThanOrEqual(1);

    const [{ avg }] = (await sequelize.query(
      "SELECT AVG(latency_ms) AS avg FROM minutehire.activity_logs WHERE action = 'AI_INTERACTION' AND latency_ms IS NOT NULL",
      { type: 'SELECT' },
    )) as [{ avg: string }];
    expect(after.ai.averageLatencyMs).toBe(Math.round(Number(avg)));
    expect(after.ai.successRate).toBeCloseTo(after.ai.success / after.ai.total, 3);
  });

  it('returns 401 without a token', async () => {
    const res = await getStats(null);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it.each(['TEACHER', 'STUDENT'] as const)('returns 403 to a %s and writes ACCESS_DENIED', async (role) => {
    const res = await getStats(role);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    const row = await ActivityLog.findOne({ where: { action: 'ACCESS_DENIED', userRole: role }, order: [['createdAt', 'DESC']] });
    expect(row?.requestPayload).toMatchObject({ path: '/api/v1/admin/stats', missingPermission: 'logs:read:all' });
  });
});

describe('startOfUtcDay', () => {
  it('returns midnight UTC of the given instant', () => {
    expect(startOfUtcDay(new Date('2026-11-29T23:59:59.999Z')).toISOString()).toBe('2026-11-29T00:00:00.000Z');
    expect(startOfUtcDay(new Date('2026-11-29T00:00:00.000Z')).toISOString()).toBe('2026-11-29T00:00:00.000Z');
  });
});
