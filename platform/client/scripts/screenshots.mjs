#!/usr/bin/env node
/**
 * Visual check: screenshots of the client at 1440 and 390 px wide, using the installed Chrome.
 *
 *   node scripts/screenshots.mjs <stage> [baseUrl]
 *   e.g. node scripts/screenshots.mjs 2.5 http://localhost:5174
 *
 * Needs the dev servers running (npm run dev in platform/). Demo passwords are read from the
 * SEED_*_PASSWORD environment variables, falling back to server/.env (never printed).
 * Output: client/screenshots/<stage>/ (git-ignored). Sends no AI messages.
 */
import { config as loadDotenv } from 'dotenv';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
loadDotenv({ path: path.resolve(here, '../../server/.env'), quiet: true });

const stage = process.argv[2] ?? '2.5';
const BASE = (process.argv[3] ?? 'http://localhost:5174').replace(/\/$/, '');
const CHROME = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = path.resolve(here, '../screenshots', stage);
const WIDTHS = [1440, 390];

const ACCOUNTS = {
  student: { email: 'student@minutehire.dev', password: process.env.SEED_STUDENT_PASSWORD },
  teacher: { email: 'teacher@minutehire.dev', password: process.env.SEED_TEACHER_PASSWORD },
  admin: { email: 'admin@minutehire.dev', password: process.env.SEED_ADMIN_PASSWORD },
};

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function loginAs(page, who) {
  const { email, password } = ACCOUNTS[who];
  if (!password) throw new Error(`Missing SEED_${who.toUpperCase()}_PASSWORD`);
  // One login per account per run: the login endpoint allows 10 attempts per 15 minutes.
  if (!tokens[who]) {
    const res = await fetch(`${BASE}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error(`login ${res.status}`);
    tokens[who] = (await res.json()).accessToken;
  }
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
  await page.evaluate((t) => localStorage.setItem('minutehire.token', t), tokens[who]);
}
const tokens = {};

const SHOTS = {
  '2.5': [
    { name: 'login', path: '/login' },
    { name: 'student', as: 'student', path: '/student' },
    {
      name: 'student-conversation',
      as: 'student',
      path: '/student',
      async prepare(page, width) {
        if (width < 1024) {
          await page.click('button[aria-label="Open conversation list"]');
          await delay(200);
        }
        const scope = width < 1024 ? '[role="dialog"] ' : 'aside ';
        const btn = await page.waitForSelector(`${scope}nav[aria-label="Conversation history"] li button`, { visible: true, timeout: 5000 });
        await btn.click();
        await page.waitForNetworkIdle({ idleTime: 300 });
      },
    },
    {
      name: 'student-history-drawer',
      as: 'student',
      path: '/student',
      only: 390,
      async prepare(page) {
        await page.click('button[aria-label="Open conversation list"]');
        await delay(300);
      },
    },
    { name: 'teacher', as: 'teacher', path: '/teacher' },
    { name: 'forbidden', as: 'student', path: '/admin' },
  ],
  '2.6': [
    { name: 'admin', as: 'admin', path: '/admin' },
    {
      name: 'admin-filtered',
      as: 'admin',
      path: '/admin',
      async prepare(page) {
        await page.select('#filter-action', 'AI_INTERACTION');
        await page.waitForNetworkIdle({ idleTime: 300 });
      },
    },
    {
      name: 'admin-drawer',
      as: 'admin',
      path: '/admin',
      async prepare(page) {
        await page.select('#filter-action', 'AI_INTERACTION');
        await page.waitForNetworkIdle({ idleTime: 300 });
        const row = await page.waitForSelector('[data-testid="log-row"]', { timeout: 5000 });
        await row.click();
        await page.waitForSelector('[role="dialog"]', { timeout: 5000 });
        await page.waitForNetworkIdle({ idleTime: 300 });
      },
    },
  ],
};

async function main() {
  const shots = SHOTS[stage];
  if (!shots) throw new Error(`Unknown stage ${stage}`);
  mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'] });
  const results = [];
  try {
    for (const width of WIDTHS) {
      for (const shot of shots) {
        if (shot.only && shot.only !== width) continue;
        const context = await browser.createBrowserContext();
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
        await page.setViewport({ width, height: width < 600 ? 844 : 900, deviceScaleFactor: 1 });
        try {
          if (shot.as) await loginAs(page, shot.as);
          await page.goto(`${BASE}${shot.path}`, { waitUntil: 'networkidle0' });
          await delay(300);
          if (shot.prepare) await shot.prepare(page, width);
          await delay(200);
          const file = path.join(OUT, `${shot.name}-${width}.png`);
          await page.screenshot({ path: file, fullPage: false });
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          results.push({ shot: `${shot.name}-${width}`, ok: true, overflowX: overflow, errors: errors.length });
          if (errors.length) console.log(`  console errors on ${shot.name}-${width}:`, errors.slice(0, 3));
        } catch (err) {
          results.push({ shot: `${shot.name}-${width}`, ok: false, error: err.message });
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
  console.table(results);
  console.log(`Saved to ${OUT}`);
  if (results.some((r) => !r.ok)) process.exit(1);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
