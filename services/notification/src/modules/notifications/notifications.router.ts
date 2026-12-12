import { Router } from 'express';
import type { UnreadCountResponse } from '@chat/shared';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import { publishToUserSafe } from '../../utils/deliver.js';
import {
  listNotificationsRequestSchema,
  markReadRequestSchema,
} from './notifications.schemas.js';
import {
  countUnread,
  listNotifications,
  markRead,
} from './notifications.service.js';
import type {
  ListNotificationsQuery,
  MarkReadBody,
} from './notifications.types.js';

const notificationsRouter = Router();

// the number on the bell when the app loads (live events keep it updated)
notificationsRouter.get('/unread-count', authenticate, async (req, res) => {
  const count = await countUnread(req.user!.userId);
  const body: UnreadCountResponse = { count };
  res.json(body);
});

// GET /notifications?before=&limit= : the bell list, newest first
notificationsRouter.get(
  '/',
  authenticate,
  validate(listNotificationsRequestSchema),
  async (req, res) => {
    // parsed by validate()
    const query = req.query as unknown as ListNotificationsQuery;
    const page = await listNotifications(req.user!.userId, query);
    res.json(page);
  },
);

// POST /notifications/read { upTo } : the bell was opened.
// Answers with the new unread count; your other open tabs get it live.
notificationsRouter.post(
  '/read',
  authenticate,
  validate(markReadRequestSchema),
  async (req, res) => {
    const userId = req.user!.userId;
    const { upTo } = req.body as MarkReadBody;
    const count = await markRead(userId, upTo);

    // not awaited: the answer doesn't wait for Redis
    void publishToUserSafe(userId, {
      type: 'notification.read',
      upTo,
      unreadCount: count,
    });

    const body: UnreadCountResponse = { count };
    res.json(body);
  },
);

export { notificationsRouter };
