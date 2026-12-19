import { Router } from 'express';
import type { WsTicketResponse } from '@chat/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { createTicket } from './ws.tickets.js';
import { isDeletedUser } from './ws.deletedUsers.js';

export const wsRouter = Router();

wsRouter.post('/ws-ticket', authenticate, async (req, res) => {
  // a deleted account's token still works for a while: no new socket
  if (await isDeletedUser(req.user!.userId)) {
    res.status(403).json({ error: { message: 'This account was deleted' } });
    return;
  }
  const body: WsTicketResponse = { ticket: await createTicket(req.user!) };
  res.set('Cache-Control', 'no-store').json(body);
});
