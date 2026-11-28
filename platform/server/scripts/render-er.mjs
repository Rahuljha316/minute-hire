#!/usr/bin/env node
/**
 * Renders src/docs/er-diagram.mmd to er-diagram.svg and er-diagram.png with mermaid-cli,
 * using an installed Chrome (CHROME_PATH, default: the standard Windows install path).
 *   npm run docs:er
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const docs = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/docs');
const chrome = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const config = path.join(mkdtempSync(path.join(tmpdir(), 'mmdc-')), 'puppeteer.json');
writeFileSync(config, JSON.stringify({ executablePath: chrome, headless: 'new' }));

const input = path.join(docs, 'er-diagram.mmd');
for (const [ext, extra] of [
  ['svg', []],
  ['png', ['-s', '2']],
]) {
  const output = path.join(docs, `er-diagram.${ext}`);
  execFileSync(
    'npx',
    ['-y', '@mermaid-js/mermaid-cli@11.4.2', '-i', input, '-o', output, '-p', config, '-b', 'white', ...extra],
    { stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, PUPPETEER_SKIP_DOWNLOAD: '1' } },
  );
  console.log(`wrote ${output}`);
}
