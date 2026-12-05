import { Router } from 'express';
import {
  verifyAccessToken,
  type AccessTokenPayload,
  type WsTicketResponse,
} from '@chat/shared';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { createTicket } from './ws.tickets.js';

export const wsRouter = Router();

wsRouter.post('/ws-ticket', async (req, res) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: { message: 'Missing access token' } });
    return;
  }

  const token = header.slice('Bearer '.length);
  let user: AccessTokenPayload;
  try {
    user = verifyAccessToken(token, env.JWT_ACCESS_SECRET);
  } catch (err) {
    logger.warn({ reason: (err as Error).message }, 'invalid access token');
    res
      .status(401)
      .json({ error: { message: 'Invalid or expired access token' } });
    return;
  }

  const body: WsTicketResponse = { ticket: await createTicket(user) };
  res.set('Cache-Control', 'no-store').json(body);
});
