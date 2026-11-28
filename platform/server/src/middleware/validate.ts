import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';

/** Parses req.body with a zod schema; a ZodError goes to the error handler as a 400. */
export const validateBody =
  (schema: ZodTypeAny): RequestHandler =>
  (req, _res, next) => {
    req.body = schema.parse(req.body ?? {});
    next();
  };

/** Parses req.query into res.locals.query (Express 5 makes req.query read-only). */
export const validateQuery =
  (schema: ZodTypeAny): RequestHandler =>
  (req, res, next) => {
    res.locals.query = schema.parse(req.query ?? {});
    next();
  };

/** Parses req.params into res.locals.params. */
export const validateParams =
  (schema: ZodTypeAny): RequestHandler =>
  (req, res, next) => {
    res.locals.params = schema.parse(req.params ?? {});
    next();
  };
