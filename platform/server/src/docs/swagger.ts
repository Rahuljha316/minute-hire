import { Router } from 'express';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';
import { SERVER_ROOT } from '../config/env.js';
import { VERSION } from '../version.js';

// Read from src/ in both dev (tsx) and production (dist/), so the YAML is the single source.
const spec = parse(readFileSync(path.join(SERVER_ROOT, 'src/docs/openapi.yaml'), 'utf8'));
spec.info.version = VERSION;

export const swaggerJsonRouter = Router().get('/', (_req, res) => {
  res.json(spec);
});

export const swaggerUiRouter = Router();
swaggerUiRouter.use(
  swaggerUi.serve,
  swaggerUi.setup(spec, {
    customSiteTitle: 'MinuteHire API',
    swaggerOptions: { persistAuthorization: true },
  }),
);
