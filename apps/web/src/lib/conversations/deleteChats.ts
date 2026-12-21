import type { ConversationItem } from '@/lib/types';
import { errorContext, logger } from '@/lib/logger';
import { deleteChat } from './deleteChat';
import { groupActions } from './groupActions';

// "Delete" on chats picked in the list's select mode: each one the same way
// its own menu does it. A direct chat is deleted (hidden for you); a group
// is left, since leaving is what takes it out of your list (for one you were
// removed from, that's its "Delete chat"). One request each, in parallel
export async function deleteChats(items: ConversationItem[]) {
  await Promise.all(
    items.map(
      ({ conversation }) =>
        conversation.type === 'group'
          ? groupActions(conversation.id)
              .onLeave()
              .catch((err) =>
                logger.warn('leave group failed', {
                  conversationId: conversation.id,
                  ...errorContext(err),
                }),
              )
          : deleteChat(conversation.id), // logs its own failure
    ),
  );
}
