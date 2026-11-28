import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { sequelize } from '../src/config/database.js';
import { bootstrapUmzug } from '../src/db/umzug.js';
import { AppError, errorHandler } from '../src/middleware/errorHandler.js';
import { requestId } from '../src/middleware/requestId.js';
import { ActivityLog, User } from '../src/models/index.js';

const app = createApp();

const ACCOUNTS = [
  { role: 'ADMIN', email: 'admin@minutehire.dev', password: () => process.env.SEED_ADMIN_PASSWORD! },
  { role: 'TEACHER', email: 'teacher@minutehire.dev', password: () => process.env.SEED_TEACHER_PASSWORD! },
  { role: 'STUDENT', email: 'student@minutehire.dev', password: () => process.env.SEED_STUDENT_PASSWORD! },
] as const;

/** Every response body is collected here and checked for password hashes at the end. */
const bodies: string[] = [];
const record = <T extends { text: string }>(res: T) => {
  bodies.push(res.text);
  return res;
};

const login = async (email: string, password: string) =>
  record(await request(app).post('/api/v1/auth/login').set('User-Agent', 'vitest').send({ email, password }));

const expectErrorFormat = (body: any, code: string) => {
  expect(body).toEqual({
    error: expect.objectContaining({ code, message: expect.any(String), requestId: expect.any(String) }),
  });
};

describe('auth', () => {
  beforeAll(async () => {
    const { migrator, seeder } = await bootstrapUmzug();
    await migrator.up();
    await seeder.up();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it.each(ACCOUNTS)('logs in as $role and updates last_login_at', async ({ role, email, password }) => {
    const res = await login(email, password());
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email, role });

    const me = record(await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${res.body.accessToken}`));
    expect(me.status).toBe(200);
    expect(me.body.user).toMatchObject({ email, role });
    expect(me.body.permissions).toEqual(
      role === 'ADMIN' ? ['logs:read:all', 'users:read'] : ['ai:converse', 'conversations:read:own'],
    );

    const user = await User.findOne({ where: { email } });
    expect(user!.lastLoginAt).toBeInstanceOf(Date);

    const logRow = await ActivityLog.findOne({ where: { userId: user!.id, action: 'LOGIN' } });
    expect(logRow).toMatchObject({ userRole: role, status: 'SUCCESS', statusCode: 200, userAgent: 'vitest' });
  });

  it('wrong password → 401 and a LOGIN_FAILED row', async () => {
    const before = await ActivityLog.count({ where: { action: 'LOGIN_FAILED' } });
    const res = await login('teacher@minutehire.dev', 'definitely-wrong');
    expect(res.status).toBe(401);
    expectErrorFormat(res.body, 'INVALID_CREDENTIALS');

    const rows = await ActivityLog.findAll({ where: { action: 'LOGIN_FAILED' }, order: [['createdAt', 'DESC']] });
    expect(rows).toHaveLength(before + 1);
    expect(rows[0]).toMatchObject({ userRole: 'TEACHER', status: 'FAILURE', statusCode: 401, userAgent: 'vitest' });
    expect(rows[0].ipAddress).toEqual(expect.any(String));
    expect(JSON.stringify(rows[0].requestPayload)).not.toContain('definitely-wrong');
  });

  it('wrong email and wrong password give the same 401 message', async () => {
    const badPassword = await login('student@minutehire.dev', 'nope-nope');
    const badEmail = await login('nobody@minutehire.dev', 'nope-nope');
    expect(badEmail.status).toBe(401);
    expect(badEmail.body.error.message).toBe(badPassword.body.error.message);
    expect(badEmail.body.error.code).toBe(badPassword.body.error.code);
  });

  it('invalid login body → 400 VALIDATION_ERROR', async () => {
    const res = record(await request(app).post('/api/v1/auth/login').send({ email: 'not-an-email' }));
    expect(res.status).toBe(400);
    expectErrorFormat(res.body, 'VALIDATION_ERROR');
  });

  it('/me without a token → 401 in the standard error format', async () => {
    const res = record(await request(app).get('/api/v1/auth/me'));
    expect(res.status).toBe(401);
    expectErrorFormat(res.body, 'UNAUTHORIZED');
  });

  it('/me with a bad token → 401', async () => {
    const res = record(await request(app).get('/api/v1/auth/me').set('Authorization', 'Bearer not.a.jwt'));
    expect(res.status).toBe(401);
    expectErrorFormat(res.body, 'UNAUTHORIZED');
  });

  it('logout → 200 and a LOGOUT row', async () => {
    const { body } = await login('student@minutehire.dev', process.env.SEED_STUDENT_PASSWORD!);
    const user = await User.findOne({ where: { email: 'student@minutehire.dev' } });
    const before = await ActivityLog.count({ where: { action: 'LOGOUT', userId: user!.id } });

    const res = record(await request(app).post('/api/v1/auth/logout').set('Authorization', `Bearer ${body.accessToken}`));
    expect(res.status).toBe(200);
    expect(await ActivityLog.count({ where: { action: 'LOGOUT', userId: user!.id, userRole: 'STUDENT' } })).toBe(before + 1);
  });

  it('logout without a token → 401', async () => {
    const res = record(await request(app).post('/api/v1/auth/logout'));
    expect(res.status).toBe(401);
  });

  it('/health reports migrations and isolation', async () => {
    const res = record(await request(app).get('/health'));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ db: 'ok', isolation: 'ok', migrations: { applied: 5, pending: 0 } });
  });

  it('serves the Swagger UI and spec', async () => {
    expect((await request(app).get('/swagger/')).status).toBe(200);
    const spec = await request(app).get('/swagger.json');
    expect(spec.body.components.securitySchemes.bearerAuth).toMatchObject({ type: 'http', scheme: 'bearer' });
    expect(Object.keys(spec.body.paths)).toEqual(
      expect.arrayContaining(['/health', '/api/v1', '/api/v1/auth/login', '/api/v1/auth/me', '/api/v1/auth/logout']),
    );
  });

  it('password_hash never appears in any response or in toJSON()', async () => {
    expect(bodies.length).toBeGreaterThan(10);
    for (const text of bodies) {
      expect(text).not.toMatch(/password_?hash/i);
      expect(text).not.toMatch(/\$2[aby]\$\d\d\$/); // bcrypt hash prefix
    }
    const withHash = await User.scope('withPassword').findOne({ where: { email: 'admin@minutehire.dev' } });
    expect(withHash!.passwordHash).toMatch(/^\$2[aby]\$10\$/); // bcrypt cost 10
    expect(JSON.stringify(withHash)).not.toMatch(/passwordHash|\$2[aby]\$/);
    expect((await User.findOne({ where: { email: 'admin@minutehire.dev' } }))!.get('passwordHash')).toBeUndefined();
  });

  it('maps Sequelize UniqueConstraintError → 409 and ValidationError → 400', async () => {
    const probe = express();
    probe.use(requestId);
    probe.get('/dup', async () => {
      await User.create({ name: 'Dup', email: 'admin@minutehire.dev', passwordHash: 'x', role: 'ADMIN' });
    });
    probe.get('/invalid', async () => {
      await User.create({ name: 'Bad', email: 'bad@minutehire.dev', passwordHash: 'x', role: 'SUPERUSER' as 'ADMIN' });
    });
    probe.get('/app', () => {
      throw new AppError(418, 'TEAPOT', 'short and stout');
    });
    probe.use(errorHandler);

    const dup = await request(probe).get('/dup');
    expect(dup.status).toBe(409);
    expectErrorFormat(dup.body, 'CONFLICT');

    const invalid = await request(probe).get('/invalid');
    expect(invalid.status).toBe(400);
    expectErrorFormat(invalid.body, 'VALIDATION_ERROR');
  });
});
