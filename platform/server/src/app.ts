import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { isProd, SERVER_ROOT } from './config/env.js';
import { apiNotFound, errorHandler } from './middleware/errorHandler.js';
import { requestId } from './middleware/requestId.js';
import { erDiagramRouter } from './docs/erDiagram.js';
import { swaggerJsonRouter, swaggerUiRouter } from './docs/swagger.js';
import { adminLogsRouter } from './modules/admin/adminLogs.routes.js';
import { adminStatsRouter } from './modules/admin/adminStats.routes.js';
import { conversationsRouter } from './modules/ai/conversations.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { VERSION } from './version.js';

const CLIENT_DIST = path.resolve(SERVER_ROOT, '../client/dist');

/** API root: name, version and docs links. */
export const apiRootRouter = express.Router().get('/', (_req, res) => {
  res.json({ name: 'MinuteHire API', version: VERSION, docs: '/swagger', openapi: '/swagger.json', erDiagram: '/er-diagram' });
});

/**
 * Every JSON route, by mount path. createApp() mounts exactly these, and the OpenAPI coverage
 * test walks them, so a new route cannot be added without appearing in openapi.yaml.
 */
export const ROUTE_MOUNTS = [
  { prefix: '/health', router: healthRouter },
  { prefix: '/api/v1', router: apiRootRouter },
  { prefix: '/api/v1/auth', router: authRouter },
  { prefix: '/api/v1/admin/logs', router: adminLogsRouter },
  { prefix: '/api/v1/admin/stats', router: adminStatsRouter },
  { prefix: '/api/v1/ai/conversations', router: conversationsRouter },
] as const;

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(requestId);
  app.use(helmet());
  if (!isProd) {
    app.use(cors({ origin: 'http://localhost:5174', credentials: true }));
  }
  app.use(express.json({ limit: '100kb' }));

  // Docs: Swagger UI, the raw spec and the ER diagram page.
  app.use('/swagger.json', swaggerJsonRouter);
  app.use('/swagger', swaggerUiRouter);
  app.use(erDiagramRouter);

  for (const { prefix, router } of ROUTE_MOUNTS) app.use(prefix, router);
  app.use('/api', apiNotFound);

  if (isProd && existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST, { index: false }));
    // SPA fallback for everything that is not an API route.
    app.get(/^(?!\/api(\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
