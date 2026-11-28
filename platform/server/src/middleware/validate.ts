import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';

/** Parses req.body with a zod schema; a ZodError goes to the error handler as a 400. */
export const validateBody =
  (schema: ZodTypeAny): RequestHandler =>
  (req, _res, next) => {
    req.body = schema.parse(req.body ?? {});
    next();
  };
