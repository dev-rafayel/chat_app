import { Router } from 'express';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import { updatePrivacySchema } from './privacy.schemas.js';
import { getPrivacy, updatePrivacy } from './privacy.service.js';

// Mounted at /privacy: your Settings → Privacy that this service checks
export const privacyRouter = Router();

// GET /privacy -> 200 { settings: { groupAdd } }
privacyRouter.get('/', authenticate, async (req, res) => {
  const settings = await getPrivacy(req.user!.userId);
  res.json({ settings });
});

// PATCH /privacy { groupAdd } -> 200 { settings }
privacyRouter.patch(
  '/',
  authenticate,
  validate(updatePrivacySchema),
  async (req, res) => {
    const userId = req.user!.userId;
    const settings = await updatePrivacy(userId, req.body);
    req.log.info({ userId, groupAdd: settings.groupAdd }, 'privacy updated');
    res.json({ settings });
  },
);
