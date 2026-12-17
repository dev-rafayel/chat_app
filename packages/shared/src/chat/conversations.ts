import { z } from 'zod';
import { uuidSchema } from '../ids.js';
import { GROUP_MEMBERS_MAX, GROUP_TITLE_MAX } from './constants.js';
import { textSchema } from './messages.js';

// Request body of POST /conversations/groups.
// memberIds = the people to add, without the creator (the server adds them).
// min 1, not 2: people can leave later until two are left anyway.
export const createGroupSchema = z.object({
  title: textSchema(GROUP_TITLE_MAX),
  memberIds: z
    .array(uuidSchema)
    .min(1)
    .max(GROUP_MEMBERS_MAX - 1)
    .refine(
      (ids) => new Set(ids).size === ids.length,
      'memberIds must not repeat',
    ),
});
