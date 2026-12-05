import type { RequestHandler } from 'express';
import type { z } from 'zod';
import { AppError } from './AppError.js';

// Checks { body, query, params } against a zod schema; on success replaces them
// with the parsed (trimmed, defaulted, coerced) values.
export function validate(schema: z.ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new AppError('Validation failed', 400, details));
    }

    const { body, query, params } = result.data as {
      body?: unknown;
      query?: unknown;
      params?: unknown;
    };
    if (body) req.body = body;
    // Express 5: req.query / req.params are getters, so they can't be assigned
    if (query) Object.defineProperty(req, 'query', { value: query });
    if (params) Object.defineProperty(req, 'params', { value: params });

    next();
  };
}
