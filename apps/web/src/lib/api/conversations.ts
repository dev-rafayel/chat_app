import { api } from './client';
import type { Conversation } from '../types';

// the chat list: chats, mute, pin, delete, and how far you've read

export function listConversations(token: string) {
  return api<{
    conversations: Conversation[];
  }>('/conversations', {
    token,
  });
}

export function getConversationWith(token: string, userId: string) {
  return api<{ conversation: Conversation }>(`/conversations/with/${userId}`, {
    token,
  });
}

// turn a chat's notifications off (muted: true) or back on (204). Your
// other tabs get conversation.muted
export function setConversationMuted(
  token: string,
  conversationId: string,
  muted: boolean,
) {
  return api<void>(`/conversations/${conversationId}/mute`, {
    method: 'PUT',
    token,
    body: { muted },
  });
}

// keep a chat at the top of your list (pinned: true) or stop (204). Your
// other tabs get conversation.pinned
export function setConversationPinned(
  token: string,
  conversationId: string,
  pinned: boolean,
) {
  return api<void>(`/conversations/${conversationId}/pinned`, {
    method: 'PUT',
    token,
    body: { pinned },
  });
}

export function markRead(
  token: string,
  conversationId: string,
  messageId: string,
) {
  return api<void>(`/conversations/${conversationId}/read`, {
    method: 'POST',
    token,
    body: { messageId },
  });
}

// "Delete chat" (direct chats, 204): its messages are hidden for you only.
// Your other tabs get conversation.cleared
export function deleteChat(token: string, conversationId: string) {
  return api<void>(`/conversations/${conversationId}`, {
    method: 'DELETE',
    token,
  });
}
