import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError } from './AppError.js';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

// must keep all 4 params: that's how Express knows it's an error handler
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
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

  // anything else is a bug
  console.error(err);
  res.status(500).json({ error: { message: 'Internal server error' } });
};
