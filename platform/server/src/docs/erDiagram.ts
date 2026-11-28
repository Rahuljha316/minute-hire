import { Router } from 'express';
import path from 'node:path';
import { SERVER_ROOT } from '../config/env.js';

// Served from src/docs in both dev and production (like openapi.yaml).
const DOCS_DIR = path.join(SERVER_ROOT, 'src/docs');

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MinuteHire ER diagram</title>
<style>
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #f6f7f9; }
  header { display: flex; flex-wrap: wrap; gap: 12px; align-items: baseline; justify-content: space-between; padding: 16px 20px; background: #fff; border-bottom: 1px solid #e3e6eb; }
  h1 { margin: 0; font-size: 18px; }
  p { margin: 4px 0 0; color: #5b6474; font-size: 14px; }
  nav a { color: #0f766e; font-weight: 600; margin-left: 16px; }
  main { padding: 20px; }
  figure { margin: 0; background: #fff; border: 1px solid #e3e6eb; border-radius: 12px; padding: 16px; overflow: auto; }
  img { display: block; max-width: 100%; height: auto; margin: 0 auto; }
  a:focus-visible { outline: 3px solid #0f766e; outline-offset: 2px; }
</style>
</head>
<body>
<header>
  <div>
    <h1>MinuteHire database (schema <code>minutehire</code>)</h1>
    <p>4 tables. users 1-to-many conversations 1-to-many messages (ON DELETE CASCADE); activity_logs reference users and conversations (ON DELETE SET NULL).</p>
  </div>
  <nav><a href="/swagger">API docs (Swagger)</a><a href="/er-diagram.png">PNG</a><a href="/er-diagram.svg">SVG</a></nav>
</header>
<main>
  <figure>
    <img src="/er-diagram.svg" alt="Entity relationship diagram: users, conversations, messages and activity_logs with their primary and foreign keys">
  </figure>
</main>
</body>
</html>`;

export const erDiagramRouter = Router();

erDiagramRouter.get('/er-diagram', (_req, res) => {
  res.type('html').send(PAGE);
});
erDiagramRouter.get('/er-diagram.svg', (_req, res) => {
  res.sendFile(path.join(DOCS_DIR, 'er-diagram.svg'));
});
erDiagramRouter.get('/er-diagram.png', (_req, res) => {
  res.sendFile(path.join(DOCS_DIR, 'er-diagram.png'));
});
erDiagramRouter.get('/er-diagram.mmd', (_req, res) => {
  res.type('text/plain').sendFile(path.join(DOCS_DIR, 'er-diagram.mmd'));
});
