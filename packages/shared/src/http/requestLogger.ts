import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { RequestHandler } from 'express';
import { pinoHttp } from 'pino-http';
import type { Logger } from '../logger.js';

// One log line per HTTP request, when its response is sent:
//   INFO: POST /messages 201   reqId: "…"  responseTime: 12
// It also puts req.log on every request: a child logger that adds the same
// reqId, so anything logged while handling that request can be found together.
// Put it first in app.ts, before the routes.
// Express trims a router's mount path from req.url while that router runs
// ("/auth/register" -> "/register"), and the line is written after that.
// originalUrl (added by Express) always keeps the full path.
function fullPath(req: IncomingMessage): string | undefined {
  return (req as IncomingMessage & { originalUrl?: string }).originalUrl ?? req.url;
}

export function createRequestLogger(logger: Logger): RequestHandler {
  return pinoHttp({
    logger,

    // reuse an id sent by the caller (e.g. a proxy), otherwise make one;
    // sent back in the response so a client can quote it in a bug report
    genReqId: (req, res) => {
      const id = req.headers['x-request-id'] ?? crypto.randomUUID();
      res.setHeader('x-request-id', id);
      return id;
    },

    // 5xx = our bug, 4xx = the client's mistake, the rest is normal traffic
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
    customSuccessMessage: (req, res) =>
      `${req.method} ${fullPath(req)} ${res.statusCode}`,
    customErrorMessage: (req, res) =>
      `${req.method} ${fullPath(req)} ${res.statusCode}`,

    // req.log adds just { reqId } to each line, not the whole request
    quietReqLogger: true,
    // The message already says method, url and status, so drop the req/res
    // objects. (The default would also log every header: the access token in
    // Authorization and the refresh token in Cookie.)
    serializers: {
      req: () => undefined,
      res: () => undefined,
    },

    // health checks would flood the log
    autoLogging: { ignore: (req) => req.url === '/health' },
  });
}
