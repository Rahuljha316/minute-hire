#!/usr/bin/env node
/**
 * Deployment smoke test (PLAN.md §8.2).
 *
 *   SMOKE_STUDENT_PASSWORD=... node scripts/smoke.mjs <BASE_URL> [--with-ai]
 *
 * Environment:
 *   SMOKE_STUDENT_EMAIL     default student@minutehire.dev
 *   SMOKE_STUDENT_PASSWORD  required (falls back to SEED_STUDENT_PASSWORD if that is set)
 *
 * --with-ai sends ONE real message to the AI provider (uses Gemini quota).
 * Prints a pass/fail table and exits 1 if any check fails. Never prints secrets or tokens.
 */

const args = process.argv.slice(2);
const withAi = args.includes('--with-ai');
const base = args.find((a) => !a.startsWith('--'));

if (!base || !/^https?:\/\//.test(base)) {
  console.error('Usage: node scripts/smoke.mjs <BASE_URL> [--with-ai]   e.g. http://localhost:4000');
  process.exit(2);
}
const BASE = base.replace(/\/+$/, '');
const EMAIL = process.env.SMOKE_STUDENT_EMAIL || 'student@minutehire.dev';
const PASSWORD = process.env.SMOKE_STUDENT_PASSWORD || process.env.SEED_STUDENT_PASSWORD;
const TIMEOUT_MS = 30_000; // generous: a sleeping free-tier instance can take a while to wake

const results = [];
let token = null;

async function http(method, path, { body, auth = false } = {}) {
  const headers = { Accept: 'application/json', 'User-Agent': 'minutehire-smoke/1.0' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  const started = Date.now();
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, json, text, type: res.headers.get('content-type') ?? '', ms: Date.now() - started };
}

async function check(name, fn) {
  const started = Date.now();
  try {
    const detail = await fn();
    results.push({ check: name, result: 'PASS', ms: Date.now() - started, detail: detail ?? '' });
  } catch (err) {
    results.push({ check: name, result: 'FAIL', ms: Date.now() - started, detail: String(err.message ?? err).slice(0, 160) });
  }
}

function expect(cond, message) {
  if (!cond) throw new Error(message);
}

const isErrorFormat = (j, code) =>
  j && j.error && typeof j.error.message === 'string' && typeof j.error.requestId === 'string' && (!code || j.error.code === code);

await check('GET /health (db, migrations, isolation)', async () => {
  const r = await http('GET', '/health');
  expect(r.status === 200, `status ${r.status}: ${r.text.slice(0, 120)}`);
  const h = r.json ?? {};
  expect(h.status === 'ok', `status=${h.status}`);
  expect(h.env === 'ok', `env=${h.env}`);
  expect(h.db === 'ok', `db=${h.db}`);
  expect(h.schema === 'minutehire', `schema=${h.schema}`);
  expect(h.migrations && h.migrations.pending === 0 && h.migrations.applied >= 5, `migrations=${JSON.stringify(h.migrations)}`);
  expect(h.isolation === 'ok', `isolation=${h.isolation}`);
  return `v${h.version}, ${h.migrations.applied} migrations, uptime ${h.uptime}s`;
});

await check('GET /api/v1', async () => {
  const r = await http('GET', '/api/v1');
  expect(r.status === 200, `status ${r.status}`);
  expect(r.json?.name === 'MinuteHire API', 'unexpected body');
  return `${r.json.name} ${r.json.version}`;
});

await check('POST /auth/login bad credentials → 401', async () => {
  const r = await http('POST', '/api/v1/auth/login', { body: { email: EMAIL, password: 'definitely-not-the-password' } });
  expect(r.status === 401, `status ${r.status}`);
  expect(isErrorFormat(r.json, 'INVALID_CREDENTIALS'), 'not the standard error format');
  return 'standard error format';
});

await check('POST /auth/login as Student → 200', async () => {
  expect(PASSWORD, 'set SMOKE_STUDENT_PASSWORD');
  const r = await http('POST', '/api/v1/auth/login', { body: { email: EMAIL, password: PASSWORD } });
  expect(r.status === 200, `status ${r.status}${r.json?.error ? ` ${r.json.error.code}` : ''}`);
  expect(typeof r.json?.accessToken === 'string', 'no accessToken');
  expect(r.json.user?.role === 'STUDENT', `role=${r.json.user?.role}`);
  token = r.json.accessToken;
  return 'token received';
});

await check('GET /auth/me → 200', async () => {
  expect(token, 'no token (login failed)');
  const r = await http('GET', '/api/v1/auth/me', { auth: true });
  expect(r.status === 200, `status ${r.status}`);
  expect(r.json?.user?.email === EMAIL, 'wrong user');
  expect(r.json.permissions?.includes('ai:converse'), 'missing ai:converse');
  return r.json.permissions.join(', ');
});

await check('Student GET /admin/logs → 403', async () => {
  expect(token, 'no token (login failed)');
  const r = await http('GET', '/api/v1/admin/logs', { auth: true });
  expect(r.status === 403, `status ${r.status}`);
  expect(isErrorFormat(r.json, 'FORBIDDEN'), 'not the standard error format');
  return 'FORBIDDEN';
});

await check('GET /swagger', async () => {
  const r = await http('GET', '/swagger/');
  expect(r.status === 200, `status ${r.status}`);
  expect(r.text.includes('swagger-ui'), 'not Swagger UI');
  return 'Swagger UI';
});

await check('GET /swagger.json', async () => {
  const r = await http('GET', '/swagger.json');
  expect(r.status === 200, `status ${r.status}`);
  expect(typeof r.json?.openapi === 'string' && r.json.paths, 'not an OpenAPI document');
  return `OpenAPI ${r.json.openapi}, ${Object.keys(r.json.paths).length} paths`;
});

await check('GET /er-diagram', async () => {
  const r = await http('GET', '/er-diagram');
  expect(r.status === 200, `status ${r.status}`);
  expect(r.type.includes('text/html') && r.text.includes('er-diagram.svg'), 'not the ER diagram page');
  const img = await http('GET', '/er-diagram.svg');
  expect(img.status === 200, `image status ${img.status}`);
  return 'page and SVG';
});

if (withAi) {
  await check('AI: one real message (--with-ai)', async () => {
    expect(token, 'no token (login failed)');
    const c = await http('POST', '/api/v1/ai/conversations', { auth: true, body: { title: 'Smoke test' } });
    expect(c.status === 201, `create status ${c.status}`);
    const m = await http('POST', `/api/v1/ai/conversations/${c.json.data.id}/messages`, {
      auth: true,
      body: { text: 'Reply with one short sentence: what is 2 + 2?', inputMode: 'TEXT' },
    });
    expect(m.status === 201, `message status ${m.status}${m.json?.error ? ` ${m.json.error.code}` : ''}`);
    expect(typeof m.json?.reply === 'string' && m.json.reply.length > 0, 'empty reply');
    return `${m.ms} ms: "${m.json.reply.slice(0, 60)}"`;
  });
}

console.log(`\nMinuteHire smoke test: ${BASE}${withAi ? ' (with AI)' : ''}`);
console.table(results);
const failed = results.filter((r) => r.result === 'FAIL').length;
console.log(failed ? `${failed} of ${results.length} checks FAILED` : `All ${results.length} checks passed`);
process.exit(failed ? 1 : 0);
