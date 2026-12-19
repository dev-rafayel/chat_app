import { Router } from 'express';
import type { WsTicketResponse } from '@chat/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { createTicket } from './tickets.service.js';
import { AppError } from '@chat/shared/http';
import { isDeletedUser } from '../../utils/deletedUsers.js';
import { ACCOUNT_DELETED } from './tickets.constants.js';

export const wsRouter = Router();

wsRouter.post('/ws-ticket', authenticate, async (req, res) => {
  // a deleted account's token still works for a while: no new socket
  if (await isDeletedUser(req.user!.userId)) {
    throw new AppError(ACCOUNT_DELETED, 403);
  }
  const body: WsTicketResponse = { ticket: await createTicket(req.user!) };
  res.set('Cache-Control', 'no-store').json(body);
});
