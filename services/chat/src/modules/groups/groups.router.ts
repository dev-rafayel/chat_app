import { Router } from 'express';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import {
  createGroupRequestSchema,
  leaveGroupSchema,
  addMembersRequestSchema,
  removeMemberSchema,
  renameGroupRequestSchema,
  groupPhotoSchema,
  makeAdminRequestSchema,
  dismissAdminSchema,
  groupSettingsRequestSchema,
} from './groups.schemas.js';
import { createGroup, leaveGroup, renameGroup } from './groups.service.js';
import { addMembers, removeMember } from './members.service.js';
import { makeAdmin, dismissAdmin } from './admins.service.js';
import { updateGroupSettings } from './group-settings.service.js';
import {
  groupPhotoStore,
  removeGroupPhoto,
  setGroupPhoto,
} from './group-photo.service.js';

// Mounted at /conversations too (a group is a conversation): creating,
// renaming, leaving, the photo, members and admins
const groupsRouter = Router();

groupsRouter.post(
  '/groups',
  authenticate,
  validate(createGroupRequestSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const conversation = await createGroup(myId, req.body);

    req.log.info(
      { conversationId: conversation.id, members: req.body.memberIds.length },
      'group created',
    );
    res.status(201).json({ conversation });
  },
);

// POST /conversations/:conversationId/leave -> 204. Groups only (400 for a
// direct chat); 404 if you're not in it
groupsRouter.post(
  '/:conversationId/leave',
  authenticate,
  validate(leaveGroupSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const { conversationId } = req.params as { conversationId: string };

    await leaveGroup(myId, conversationId);
    req.log.info({ conversationId, userId: myId }, 'group left');
    res.status(204).end();
  },
);

// POST /conversations/:conversationId/members { memberIds } -> 200
// { conversation }. Admins only (403); ids already in it are
// skipped; 400 when it would pass GROUP_MEMBERS_MAX
groupsRouter.post(
  '/:conversationId/members',
  authenticate,
  validate(addMembersRequestSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const { conversationId } = req.params as { conversationId: string };

    const { conversation, added } = await addMembers(
      myId,
      conversationId,
      req.body,
    );
    req.log.info(
      { conversationId, userId: myId, added: added.length },
      'group members added',
    );
    res.json({ conversation });
  },
);

// DELETE /conversations/:conversationId/members/:userId -> 204. The group's
// admins only (403); 400 for yourself (leave instead); 404 if not a member
groupsRouter.delete(
  '/:conversationId/members/:userId',
  authenticate,
  validate(removeMemberSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const { conversationId, userId } = req.params as {
      conversationId: string;
      userId: string;
    };

    await removeMember(myId, conversationId, userId);
    req.log.info(
      { conversationId, userId: myId, removedUserId: userId },
      'group member removed',
    );
    res.status(204).end();
  },
);

// PATCH /conversations/:conversationId { title } -> 200 { conversation }.
// Admins only (403); 400 for a direct chat
groupsRouter.patch(
  '/:conversationId',
  authenticate,
  validate(renameGroupRequestSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const { conversationId } = req.params as { conversationId: string };

    const conversation = await renameGroup(myId, conversationId, req.body);
    // no title in the log: it's user content
    req.log.info({ conversationId, userId: myId }, 'group renamed');
    res.json({ conversation });
  },
);

// PUT /conversations/:conversationId/photo, body = the image bytes
// (image/jpeg, png or webp) -> 200 { conversation }. Admins only (403);
// 413 over 2 MB, 415 not a real image
groupsRouter.put(
  '/:conversationId/photo',
  authenticate,
  validate(groupPhotoSchema),
  groupPhotoStore.readBody,
  async (req, res) => {
    const myId = req.user!.userId;
    const { conversationId } = req.params as { conversationId: string };
    const conversation = await setGroupPhoto(myId, conversationId, req.body);
    req.log.info({ conversationId, userId: myId }, 'group photo changed');
    res.json({ conversation });
  },
);

// DELETE /conversations/:conversationId/photo -> 200 { conversation }:
// back to the group icon. Admins only (403)
groupsRouter.delete(
  '/:conversationId/photo',
  authenticate,
  validate(groupPhotoSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const { conversationId } = req.params as { conversationId: string };
    const conversation = await removeGroupPhoto(myId, conversationId);
    req.log.info({ conversationId, userId: myId }, 'group photo removed');
    res.json({ conversation });
  },
);

// PATCH /conversations/:conversationId/settings { onlyAdminsSend?,
// onlyAdminsAdd? } -> 200 { conversation }. Admins only (403); 400 for a
// direct chat or an empty body
groupsRouter.patch(
  '/:conversationId/settings',
  authenticate,
  validate(groupSettingsRequestSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const { conversationId } = req.params as { conversationId: string };
    const conversation = await updateGroupSettings(
      myId,
      conversationId,
      req.body,
    );
    req.log.info(
      { conversationId, userId: myId, ...req.body },
      'group settings changed',
    );
    res.json({ conversation });
  },
);

// POST /conversations/:conversationId/admin { userId } -> 200
// { conversation }. Admins only (403): userId becomes an admin too (you stay
// one). 400 for yourself; 404 if they're not a member
groupsRouter.post(
  '/:conversationId/admin',
  authenticate,
  validate(makeAdminRequestSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const { conversationId } = req.params as { conversationId: string };

    const conversation = await makeAdmin(myId, conversationId, req.body);
    req.log.info(
      { conversationId, userId: myId, newAdminId: req.body.userId },
      'group admin added',
    );
    res.json({ conversation });
  },
);

// DELETE /conversations/:conversationId/admin/:userId -> 200
// { conversation }. Admins only (403): userId is no longer an admin (still
// a member). 400 for yourself; 404 if they're not a member
groupsRouter.delete(
  '/:conversationId/admin/:userId',
  authenticate,
  validate(dismissAdminSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const { conversationId, userId } = req.params as {
      conversationId: string;
      userId: string;
    };

    const conversation = await dismissAdmin(myId, conversationId, userId);
    req.log.info(
      { conversationId, userId: myId, dismissedUserId: userId },
      'group admin dismissed',
    );
    res.json({ conversation });
  },
);

export { groupsRouter };
