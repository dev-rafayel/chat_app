import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { Logger } from '../logger.js';
import { AppError } from './AppError.js';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

// Takes the service's logger (like createAuthenticate takes its secret):
// shared code doesn't know which service it runs in.
export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  // must keep all 4 params: that's how Express knows it's an error handler
  return (err, req, res, _next) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: { message: err.message, details: err.details },
      });
      return;
    }

    // Malformed JSON body (thrown by express.json())
    if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: { message: 'Invalid JSON body' } });
      return;
    }

    // Other client errors raised by Express itself or its middleware, e.g.
    // express.json() with a body over the limit (413). They carry a 4xx
    // `status` and a safe message; pass them through instead of a 500.
    const status = err?.status ?? err?.statusCode;
    if (typeof status === 'number' && status >= 400 && status < 500) {
      res.status(status).json({ error: { message: err.message } });
      return;
    }

    // anything else is a bug. req.log (from the request logger) adds the
    // request's id; the plain logger is the fallback if it isn't installed.
    (req.log ?? logger).error(
      { err, method: req.method, url: req.originalUrl },
      'unhandled error',
    );
    res.status(500).json({ error: { message: 'Internal server error' } });
  };
}
