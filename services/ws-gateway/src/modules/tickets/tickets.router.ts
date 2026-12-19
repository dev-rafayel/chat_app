import { Router } from 'express';
import type { WsTicketResponse } from '@chat/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { createTicket } from './tickets.service.js';

export const wsRouter = Router();

wsRouter.post('/ws-ticket', authenticate, async (req, res) => {
  const body: WsTicketResponse = { ticket: await createTicket(req.user!) };
  res.set('Cache-Control', 'no-store').json(body);
});
