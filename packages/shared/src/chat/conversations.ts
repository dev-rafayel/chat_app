import { z } from 'zod';
import { uuidSchema } from '../ids.js';
import { GROUP_MEMBERS_MAX, GROUP_TITLE_MAX } from './constants.js';
import { textSchema } from './messages.js';

// People to put in a group: at least one, no repeats, and never more than
// a group can hold besides one person already in it
const memberIdsSchema = z
  .array(uuidSchema)
  .min(1)
  .max(GROUP_MEMBERS_MAX - 1)
  .refine(
    (ids) => new Set(ids).size === ids.length,
    'memberIds must not repeat',
  );

// Request body of POST /conversations/groups.
// memberIds = the people to add, without the creator (the server adds them).
// min 1, not 2: people can leave later until two are left anyway.
export const createGroupSchema = z.object({
  title: textSchema(GROUP_TITLE_MAX),
  memberIds: memberIdsSchema,
});

// Request body of POST /conversations/:conversationId/members (the group's
// admin only). Ids already in the group are skipped.
export const addMembersSchema = z.object({
  memberIds: memberIdsSchema,
});

// Request body of POST /conversations/:conversationId/admin (the group's
// admins only): the member who becomes an admin too
export const makeAdminSchema = z.object({
  userId: uuidSchema,
});

// Request body of PATCH /conversations/:conversationId (the group's admin
// only): a new title, checked like the one a group is created with
export const renameGroupSchema = z.object({
  title: textSchema(GROUP_TITLE_MAX),
});

// Request body of PATCH /conversations/:conversationId/settings (the
// group's admins only): the switches to change, at least one
export const groupSettingsSchema = z
  .object({
    onlyAdminsSend: z.boolean().optional(),
    onlyAdminsAdd: z.boolean().optional(),
  })
  .refine(
    (s) => s.onlyAdminsSend !== undefined || s.onlyAdminsAdd !== undefined,
    'Nothing to change',
  );

// Settings → Privacy → "Who can add me to groups":
// - everyone: anyone can (the default)
// - contacts: only people you've chatted with (a direct chat with messages)
// - nobody: no one
export const GROUP_ADD_POLICIES = ['everyone', 'contacts', 'nobody'] as const;

// GET /privacy answers this; PATCH /privacy takes it (the chat service)
export const privacySettingsSchema = z.object({
  groupAdd: z.enum(GROUP_ADD_POLICIES),
});

// Request body of PUT /conversations/:conversationId/mute: true = no
// notifications from this chat (except when someone @mentions you)
export const muteSchema = z.object({
  muted: z.boolean(),
});

// Request body of PUT /conversations/:conversationId/pinned: true = keep
// this chat at the top of your list
export const pinChatSchema = z.object({
  pinned: z.boolean(),
});
