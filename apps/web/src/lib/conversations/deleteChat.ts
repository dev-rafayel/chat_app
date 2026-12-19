import { deleteChat as deleteChatRequest } from '@/lib/api';
import { errorContext, logger } from '@/lib/logger';
import { getAccessToken } from '@/lib/session';
import * as chat from '@/lib/stores/chat';
import { onCleared } from '@/lib/stores/conversations';
import { DELETE_CHAT_CONFIRM_TEXT } from '@/constants';

// "Delete chat" in a direct chat's header: asks first, then the server
// hides its messages for you only. It leaves the list and closes here right
// away; your other tabs follow with conversation.cleared
export async function deleteChat(conversationId: string) {
  const token = getAccessToken();
  if (!token) return;
  if (!window.confirm(DELETE_CHAT_CONFIRM_TEXT)) return;
  try {
    await deleteChatRequest(token, conversationId);
    chatCleared(conversationId);
  } catch (err) {
    logger.warn('delete chat failed', { conversationId, ...errorContext(err) });
  }
}

// deleted here or in another tab: out of the list, closed, and its cached
// messages forgotten (opening it again shows only what comes after)
export function chatCleared(conversationId: string) {
  onCleared(conversationId);
  chat.forget(conversationId);
  chat.close(conversationId);
}
