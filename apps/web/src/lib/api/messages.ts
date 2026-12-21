import { api } from './client';
import type {
  ChatMessage,
  DeleteScope,
  PinnedMessage,
  PinsResponse,
  MessagesPage,
  MessageSearchResult,
  SendMessageInput,
  ReactionsResponse,
} from '@chat/shared';

// messages: history, send, edit, delete, search, pins and reactions

export function sendMessage(token: string, input: SendMessageInput) {
  return api<{ message: ChatMessage }>('/messages', {
    method: 'POST',
    token,
    body: input,
  });
}

// one page of history, oldest → newest. Without `before`: the newest page;
// with it: the page just older than that message (pass the last nextCursor)

export function getMessages(
  token: string,
  conversationId: string,
  before?: string,
) {
  const query = before ? `?${new URLSearchParams({ before })}` : '';
  return api<MessagesPage>(
    `/conversations/${conversationId}/messages${query}`,
    { token },
  );
}

// matches of `q` in one chat, newest first (ids; the list loads the text)

export function searchMessages(
  token: string,
  conversationId: string,
  q: string,
) {
  return api<MessageSearchResult>(
    `/conversations/${conversationId}/messages/search?${new URLSearchParams({ q })}`,
    { token },
  );
}

// scope: 'everyone' (your own message, gone for all) or 'me' (hidden only
// for you)
export function deleteMessage(
  token: string,
  messageId: string,
  scope: DeleteScope,
) {
  return api<void>(`/messages/${messageId}?for=${scope}`, {
    method: 'DELETE',
    token,
  });
}

// mentionIds: who the new text @mentions (groups; missing = unchanged)

export function editMessage(
  token: string,
  messageId: string,
  body: string,
  mentionIds?: string[],
) {
  return api<{ message: ChatMessage }>(`/messages/${messageId}`, {
    method: 'PATCH',
    token,
    body: { body, mentionIds },
  });
}

// a chat's pinned messages, newest pin first
export function getPins(token: string, conversationId: string) {
  return api<PinsResponse>(`/conversations/${conversationId}/pins`, { token });
}

// pin a message (any member). Already pinned: the same pin back

export function pinMessage(token: string, messageId: string) {
  return api<{ pin: PinnedMessage }>(`/messages/${messageId}/pin`, {
    method: 'PUT',
    token,
  });
}

export function unpinMessage(token: string, messageId: string) {
  return api<void>(`/messages/${messageId}/pin`, { method: 'DELETE', token });
}

export function setReaction(token: string, messageId: string, emoji: string) {
  return api<ReactionsResponse>(`/messages/${messageId}/reaction`, {
    method: 'PUT',
    token,
    body: { emoji },
  });
}

export function removeReaction(token: string, messageId: string) {
  return api<ReactionsResponse>(`/messages/${messageId}/reaction`, {
    method: 'DELETE',
    token,
  });
}
