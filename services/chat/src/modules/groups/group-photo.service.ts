import { fileURLToPath } from 'node:url';
import { eq } from 'drizzle-orm';
import { createImageStore } from '@chat/shared/http';
import type { Conversation, ConversationPhotoChangedEvent } from '@chat/shared';
import { db } from '../../db/client.js';
import { conversations } from '../../db/schema.js';
import { publishToUser } from '../../utils/deliver.js';
import { logger } from '../../utils/logger.js';
import { assertGroupAdmin, groupView } from './groups.service.js';
import { deliverLine, saveLine } from './lines.service.js';

// services/chat/uploads/group-photos (git-ignored), served by app.ts
export const groupPhotoStore = createImageStore({
  dir: fileURLToPath(
    new URL('../../../uploads/group-photos/', import.meta.url),
  ),
  urlPrefix: '/conversations/photos/',
  onRemoveError: (err, file) =>
    logger.warn({ err, file }, 'old group photo not deleted'),
});

// Like renaming: admins only (403), a line in the chat ("Ann changed the
// group photo"), and conversation.photo_changed to every member so their
// list and header update. The group row is locked (FOR UPDATE), so two
// admins at once can't both delete the same "old" file
async function replacePhoto(
  myId: string,
  conversationId: string,
  avatarUrl: string | null,
): Promise<Conversation> {
  const { view, line, members, oldUrl } = await db.transaction(async (tx) => {
    const members = await assertGroupAdmin(tx, conversationId, myId);
    const [current] = await tx
      .select({ avatarUrl: conversations.avatarUrl })
      .from(conversations)
      .where(eq(conversations.id, conversationId))
      .for('update');
    const oldUrl = current?.avatarUrl ?? null;

    // removing a photo that isn't there: nothing to say in the chat
    if (avatarUrl === null && oldUrl === null) {
      return {
        view: await groupView(tx, conversationId, myId),
        line: null,
        members,
        oldUrl,
      };
    }

    await tx
      .update(conversations)
      .set({ avatarUrl })
      .where(eq(conversations.id, conversationId));
    const line = await saveLine(tx, conversationId, myId, 'photo_changed', {
      body: avatarUrl ? '' : 'removed',
    });
    return {
      view: await groupView(tx, conversationId, myId),
      line,
      members,
      oldUrl,
    };
  });

  if (line) {
    await groupPhotoStore.remove(oldUrl);
    const event: ConversationPhotoChangedEvent = {
      type: 'conversation.photo_changed',
      conversationId,
      avatarUrl,
    };
    await Promise.allSettled(members.map((id) => publishToUser(id, event)));
    await deliverLine(line, members);
  }
  return view;
}

// PUT body = the image bytes: saved first, then the group points at it
export async function setGroupPhoto(
  myId: string,
  conversationId: string,
  data: unknown,
): Promise<Conversation> {
  const url = await groupPhotoStore.save(conversationId, data);
  try {
    return await replacePhoto(myId, conversationId, url);
  } catch (err) {
    await groupPhotoStore.remove(url); // not an admin, etc.: drop the file
    throw err;
  }
}

export function removeGroupPhoto(
  myId: string,
  conversationId: string,
): Promise<Conversation> {
  return replacePhoto(myId, conversationId, null);
}
