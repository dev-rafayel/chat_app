import { Router } from 'express';
import type { UnreadCountResponse } from '@chat/shared';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import { publishToUserSafe } from '../../utils/deliver.js';
import {
  listNotificationsRequestSchema,
  markReadRequestSchema,
  updateSettingsRequestSchema,
} from './notifications.schemas.js';
import { getSettings, updateSettings } from './settings.service.js';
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

// GET /notifications/settings -> { settings }: Settings → Notifications
notificationsRouter.get('/settings', authenticate, async (req, res) => {
  const settings = await getSettings(req.user!.userId);
  res.json({ settings });
});

// PUT /notifications/settings { …only the ones that change } -> { settings }
// (all of them). Your other tabs get notification.settings
notificationsRouter.put(
  '/settings',
  authenticate,
  validate(updateSettingsRequestSchema),
  async (req, res) => {
    const userId = req.user!.userId;
    const settings = await updateSettings(userId, req.body);
    req.log.info(
      { userId, changed: Object.keys(req.body) },
      'notification settings changed',
    );
    res.json({ settings });
  },
);

export { notificationsRouter };
