import { readFileSync } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { createApp, ROUTE_MOUNTS } from '../src/app.js';
import { sequelize } from '../src/config/database.js';
import { SERVER_ROOT } from '../src/config/env.js';

const app = createApp();
const spec = parse(readFileSync(path.join(SERVER_ROOT, 'src/docs/openapi.yaml'), 'utf8'));
const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

interface RouteLayer {
  route?: { path: string; methods: Record<string, boolean> };
}

/** Every Express route from ROUTE_MOUNTS as "METHOD /openapi/{style}/path". */
function expressRoutes(): string[] {
  const out: string[] = [];
  for (const { prefix, router } of ROUTE_MOUNTS) {
    for (const layer of (router as unknown as { stack: RouteLayer[] }).stack) {
      if (!layer.route) continue;
      const sub = layer.route.path === '/' ? '' : layer.route.path;
      const full = `${prefix}${sub}`.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
      for (const [method, on] of Object.entries(layer.route.methods)) {
        if (on && method !== '_all') out.push(`${method.toUpperCase()} ${full}`);
      }
    }
  }
  return out.sort();
}

function specOperations() {
  const ops: { key: string; path: string; method: string; op: any }[] = [];
  for (const [p, item] of Object.entries<any>(spec.paths)) {
    for (const m of METHODS) if (item[m]) ops.push({ key: `${m.toUpperCase()} ${p}`, path: p, method: m, op: item[m] });
  }
  return ops;
}

const DOC_PATHS = ['/swagger.json', '/er-diagram'];
const PUBLIC = ['GET /health', 'GET /api/v1', 'POST /api/v1/auth/login', 'GET /swagger.json', 'GET /er-diagram'];

afterAll(async () => {
  await sequelize.close();
});

describe('OpenAPI coverage', () => {
  it('finds the routes to check', () => {
    expect(expressRoutes().length).toBeGreaterThanOrEqual(12);
  });

  it('documents every Express route', () => {
    const documented = new Set(specOperations().map((o) => o.key));
    const missing = expressRoutes().filter((r) => !documented.has(r));
    expect(missing).toEqual([]);
  });

  it('documents no route that does not exist', () => {
    const routes = new Set(expressRoutes());
    const extra = specOperations()
      .filter((o) => !DOC_PATHS.includes(o.path))
      .map((o) => o.key)
      .filter((k) => !routes.has(k));
    expect(extra).toEqual([]);
  });

  describe.each(specOperations())('$key', ({ key, op }) => {
    it('has a summary, a description and a tag', () => {
      expect(op.summary).toEqual(expect.any(String));
      expect(op.description?.trim().length).toBeGreaterThan(10);
      expect(op.tags?.length).toBeGreaterThan(0);
    });

    it('declares security correctly (bearerAuth, or explicitly public)', () => {
      if (PUBLIC.includes(key)) {
        expect(op.security).toEqual([]);
      } else {
        expect(op.security).toEqual([{ bearerAuth: [] }]);
        expect(op.responses['401']).toBeDefined();
      }
    });

    it('has a success response with a schema and an example', () => {
      const success = Object.entries<any>(op.responses).find(([code]) => code.startsWith('2'));
      expect(success).toBeDefined();
      const content = Object.values<any>(success![1].content ?? {})[0];
      expect(content?.schema).toBeDefined();
      expect(content.example ?? content.examples).toBeDefined();
    });

    it('documents at least one error response', () => {
      expect(Object.keys(op.responses).some((c) => /^[45]/.test(c))).toBe(true);
    });

    it('has a request body schema and example when it takes a body', () => {
      if (!op.requestBody) return;
      const content = op.requestBody.content['application/json'];
      expect(content.schema).toBeDefined();
      const hasExample = content.example ?? content.examples ?? Object.values<any>(content.schema.properties ?? {}).some((p) => p.example !== undefined);
      expect(hasExample).toBeTruthy();
    });
  });

  it('protected admin and AI routes document 403', () => {
    for (const { key, op } of specOperations()) {
      if (key.includes('/admin/') || key.includes('/ai/')) expect(op.responses['403'], key).toBeDefined();
    }
  });

  it('says the logout token stays valid until it expires', () => {
    expect(spec.paths['/api/v1/auth/logout'].post.description).toMatch(/stays valid until it\s+expires/);
  });

  it('links the ER diagram from the info section', () => {
    expect(spec.info.description).toContain('(/er-diagram)');
  });

  it('every $ref resolves', () => {
    const refs = JSON.stringify(spec).match(/"\$ref":"[^"]+"/g) ?? [];
    for (const raw of refs) {
      const ref = raw.slice(8, -1);
      const target = ref
        .replace('#/', '')
        .split('/')
        .reduce<any>((node, part) => node?.[part], spec);
      expect(target, ref).toBeDefined();
    }
  });
});

describe('docs endpoints', () => {
  it('GET /swagger.json serves the spec', async () => {
    const res = await request(app).get('/swagger.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(Object.keys(res.body.paths)).toEqual(Object.keys(spec.paths));
  });

  it('GET /swagger serves Swagger UI', async () => {
    const res = await request(app).get('/swagger/').redirects(1);
    expect(res.status).toBe(200);
    expect(res.text).toContain('swagger-ui');
  });

  it('GET /er-diagram serves an HTML page with the image and a link to /swagger', async () => {
    const res = await request(app).get('/er-diagram');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('<img src="/er-diagram.svg"');
    expect(res.text).toContain('href="/swagger"');
  });

  it.each([
    ['/er-diagram.svg', /image\/svg\+xml/],
    ['/er-diagram.png', /image\/png/],
    ['/er-diagram.mmd', /text\/plain/],
  ])('GET %s serves the file', async (url, type) => {
    const res = await request(app).get(url);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(type);
  });

  it('the Mermaid source covers the 4 tables and their relations', () => {
    const mmd = readFileSync(path.join(SERVER_ROOT, 'src/docs/er-diagram.mmd'), 'utf8');
    for (const table of ['users', 'conversations', 'messages', 'activity_logs']) expect(mmd).toMatch(new RegExp(`^\\s+${table} \\{`, 'm'));
    expect(mmd).toContain('users ||--o{ conversations');
    expect(mmd).toContain('conversations ||--o{ messages');
    expect(mmd).toMatch(/CASCADE/);
    expect(mmd).toMatch(/SET NULL/);
  });

  it('GET /api/v1 links the docs', async () => {
    const res = await request(app).get('/api/v1');
    expect(res.body).toMatchObject({ docs: '/swagger', openapi: '/swagger.json', erDiagram: '/er-diagram' });
  });
});
