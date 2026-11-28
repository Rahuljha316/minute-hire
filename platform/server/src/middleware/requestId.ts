import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      id: string;
      /** Date.now() when the request arrived; the activity log derives latency_ms from it. */
      startedAt: number;
    }
  }
}

const SAFE_ID = /^[A-Za-z0-9._-]{1,128}$/;

/** Reuses a well-formed incoming X-Request-Id, otherwise generates one, and echoes it back. */
export const requestId: RequestHandler = (req, res, next) => {
  req.startedAt = Date.now();
  const incoming = req.get('x-request-id');
  req.id = incoming && SAFE_ID.test(incoming) ? incoming : randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
};
