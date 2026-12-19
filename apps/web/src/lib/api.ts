import type {
  RequestOptions,
  AuthResponse,
  User,
  Profile,
  MessageResponse,
  ResetCodeResponse,
  SearchUser,
  Conversation,
} from './types';
import { ApiError } from './apiError';
import { logger } from './logger';
import { getAccessToken, refreshSession } from './session';
import type {
  NotificationSettings,
  NotificationSettingsUpdate,
  ChatMessage,
  PinnedMessage,
  PinsResponse,
  CreateGroupInput,
  MessagesPage,
  MessageSearchResult,
  SendMessageInput,
  WsTicketResponse,
  UnreadCountResponse,
  NotificationsPage,
  ReactionsResponse,
} from '@chat/shared';

function send(path: string, options: RequestOptions, token?: string) {
  const headers: Record<string, string> = {};
  // a Blob (a photo) is sent as it is, with its own type; anything else as JSON
  const raw = options.body instanceof Blob ? options.body : null;
  if (raw) headers['Content-Type'] = raw.type;
  else if (options.body !== undefined)
    headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;

  return fetch(path, {
    method: options.method ?? 'GET',
    headers,
    body:
      raw ??
      (options.body !== undefined ? JSON.stringify(options.body) : undefined),
  });
}

export async function api<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  // the request never got an answer (offline, Next dev server down):
  // the backend never saw it, so only the browser can report it
  const sendLogged = async (token?: string) => {
    try {
      return await send(path, options, token);
    } catch (err) {
      logger.error('network error', {
        method,
        path,
        message: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  };

  let res = await sendLogged(options.token);

  // The access token expired (15 min): renew it once and retry once.
  // Only for requests that sent a token, so login/refresh themselves never loop.
  if (res.status === 401 && options.token) {
    // another request may already have renewed it while this one was in flight
    const latest = getAccessToken();
    const token =
      latest && latest !== options.token
        ? latest
        : (await refreshSession())?.accessToken;

    // no token = the session is over; the 401 below ends up in the caller,
    // and AuthProvider has already switched to "logged out"
    if (token) res = await sendLogged(token);
  }

  // 5xx: a server bug, or the proxy couldn't reach a service (e.g. auth not
  // running). 4xx are normal app flow (401 → refresh, 404 → empty chat).
  if (res.status >= 500) {
    logger.error('api error', { method, path, status: res.status });
  }

  if (res.status === 204) return undefined as T; // e.g. logout: success, no body

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    // our backend's errorHandler always answers { error: { message, details? } }
    throw new ApiError(
      data?.error?.message ?? 'Something went wrong',
      res.status,
      data?.error?.details,
    );
  }

  return data as T;
}

// auth endpoints

// creates the account NOT activated: no session, an activation link is emailed
export function register(input: {
  username: string;
  email: string;
  password: string;
  phone: string; // international, "+374 91 234567"
}) {
  return api<{ user: User; activationRequired: true }>('/auth/register', {
    method: 'POST',
    body: input,
  });
}

// your own profile; for now only the display name (the welcome screen)
export function updateMe(token: string, displayName: string) {
  return api<{ user: User }>('/auth/me', {
    method: 'PATCH',
    token,
    body: { displayName },
  });
}

// the token from the emailed link -> activated AND signed in (like login)
export function activate(token: string) {
  return api<AuthResponse>('/auth/activate', {
    method: 'POST',
    body: { token },
  });
}

// always the same answer, whether the account exists or not
export function resendActivation(email: string) {
  return api<MessageResponse>('/auth/resend-activation', {
    method: 'POST',
    body: { email },
  });
}

export function login(username: string, password: string) {
  return api<AuthResponse>('/auth/login', {
    method: 'POST',
    body: { username, password },
  });
}

export function logout() {
  return api<void>('/auth/logout', {
    method: 'POST',
  });
}

export function me(accessToken: string) {
  return api<{ user: User }>('/auth/me', { token: accessToken });
}

// the same endpoint, typed with everything it returns (email, phone, ...)
export function getProfile(accessToken: string) {
  return api<{ user: Profile }>('/auth/me', { token: accessToken });
}

// Settings → Account: a new username or phone ("+374 91 234567");
// answers with your whole profile, saved
// your profile photo: `photo` is the square image from squarePhoto()
export function uploadAvatar(accessToken: string, photo: Blob) {
  return api<{ user: Profile }>('/auth/me/avatar', {
    method: 'PUT',
    token: accessToken,
    body: photo,
  });
}

// back to the letter circle
export function removeAvatar(accessToken: string) {
  return api<{ user: Profile }>('/auth/me/avatar', {
    method: 'DELETE',
    token: accessToken,
  });
}

export function updateAccount(
  accessToken: string,
  changes: { username: string },
) {
  return api<{ user: Profile }>('/auth/me', {
    method: 'PATCH',
    token: accessToken,
    body: changes,
  });
}

// changing your phone, step 1: phone is the NEW number ("+374 91 234567");
// a code is emailed to you. maskedEmail: where it went ("an•••@gmail.com").
// The next one can be asked for after resendAfterSeconds
export function requestPhoneCode(accessToken: string, phone: string) {
  return api<{
    maskedEmail: string;
    resendAfterSeconds: number;
    expiresInSeconds: number;
  }>('/auth/me/phone/code', {
    method: 'POST',
    token: accessToken,
    body: { phone },
  });
}

// step 2: that code saves the number; answers with your profile
export function confirmPhoneChange(accessToken: string, code: string) {
  return api<{ user: Profile }>('/auth/me/phone', {
    method: 'POST',
    token: accessToken,
    body: { code },
  });
}

// Settings → Privacy; answers with your whole profile, saved
// Settings → Account → Delete account (soft delete). Every session ends,
// this one too: the caller then logs out locally.
export function deleteAccount(accessToken: string, currentPassword: string) {
  return api<void>('/auth/me', {
    method: 'DELETE',
    token: accessToken,
    body: { currentPassword },
  });
}

// Settings → Account. Other devices are logged out, this one stays.
export function changePassword(
  accessToken: string,
  currentPassword: string,
  newPassword: string,
) {
  return api<void>('/auth/change-password', {
    method: 'POST',
    token: accessToken,
    body: { currentPassword, newPassword },
  });
}

export function updatePrivacy(accessToken: string, showOnline: boolean) {
  return api<{ user: Profile }>('/auth/me', {
    method: 'PATCH',
    token: accessToken,
    body: { showOnline },
  });
}

// password reset

// email the user a 6-digit code
export function requestResetCode(email: string) {
  return api<ResetCodeResponse>('/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
}

// check the code
export function verifyResetCode(email: string, code: string) {
  return api<MessageResponse>('/auth/verify-reset-code', {
    method: 'POST',
    body: { email, code },
  });
}

// set the new password
export function resetPassword(
  email: string,
  code: string,
  newPassword: string,
) {
  return api<MessageResponse>('/auth/reset-password', {
    method: 'POST',
    body: { email, code, newPassword },
  });
}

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

// a group with you as its owner; its members get conversation.created
export function createGroup(token: string, input: CreateGroupInput) {
  return api<{ conversation: Conversation }>('/conversations/groups', {
    method: 'POST',
    token,
    body: input,
  });
}

// you leave a group (204). Its members (and your other tabs) get
// conversation.member_left
export function leaveGroup(token: string, conversationId: string) {
  return api<void>(`/conversations/${conversationId}/leave`, {
    method: 'POST',
    token,
  });
}

// the group's admin adds people; returns the group as it is now
export function addGroupMembers(
  token: string,
  conversationId: string,
  memberIds: string[],
) {
  return api<{ conversation: Conversation }>(
    `/conversations/${conversationId}/members`,
    { method: 'POST', token, body: { memberIds } },
  );
}

// the group's admin gives it a new title; returns the group as it is now
// a group's photo (admins only): `photo` is the square from squarePhoto()
export function uploadGroupPhoto(
  accessToken: string,
  conversationId: string,
  photo: Blob,
) {
  return api<{ conversation: Conversation }>(
    `/conversations/${conversationId}/photo`,
    { method: 'PUT', token: accessToken, body: photo },
  );
}

// back to the group icon
export function removeGroupPhoto(accessToken: string, conversationId: string) {
  return api<{ conversation: Conversation }>(
    `/conversations/${conversationId}/photo`,
    { method: 'DELETE', token: accessToken },
  );
}

export function renameGroup(
  token: string,
  conversationId: string,
  title: string,
) {
  return api<{ conversation: Conversation }>(
    `/conversations/${conversationId}`,
    { method: 'PATCH', token, body: { title } },
  );
}

// the group's admin hands the role to another member; returns the group
export function makeGroupAdmin(
  token: string,
  conversationId: string,
  userId: string,
) {
  return api<{ conversation: Conversation }>(
    `/conversations/${conversationId}/admin`,
    { method: 'POST', token, body: { userId } },
  );
}

// an admin takes the role away from another admin (still a member);
// returns the group
export function dismissGroupAdmin(
  token: string,
  conversationId: string,
  userId: string,
) {
  return api<{ conversation: Conversation }>(
    `/conversations/${conversationId}/admin/${userId}`,
    { method: 'DELETE', token },
  );
}

// the group's admin removes someone (204)
export function removeGroupMember(
  token: string,
  conversationId: string,
  userId: string,
) {
  return api<void>(`/conversations/${conversationId}/members/${userId}`, {
    method: 'DELETE',
    token,
  });
}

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

export function getWsTicket(token: string) {
  return api<WsTicketResponse>('/ws-ticket', {
    method: 'POST',
    token,
  });
}

// "New chat": the one user with exactly this number, or a 404 ApiError.
// A POST so the number isn't in the URL (URLs end up in logs).
export function findUserByPhone(token: string, phone: string) {
  return api<{ user: SearchUser }>('/auth/users/find-by-phone', {
    method: 'POST',
    token,
    body: { phone },
  });
}

export function getUsersByIds(token: string, ids: string[]) {
  const query = `?${new URLSearchParams({ ids: ids.join(',') })}`;
  return api<{ users: SearchUser[] }>(`/auth/users/by-ids${query}`, {
    token,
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

export function deleteMessage(token: string, messageId: string) {
  return api<void>(`/messages/${messageId}`, {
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

// favorites: user ids, newest first
export function getFavorites(token: string) {
  return api<{ userIds: string[] }>('/favorites', { token });
}

export function addFavorite(token: string, userId: string) {
  return api<void>(`/favorites/${userId}`, { method: 'PUT', token });
}

export function removeFavorite(token: string, userId: string) {
  return api<void>(`/favorites/${userId}`, { method: 'DELETE', token });
}

// blocks: user ids I blocked, newest first
export function getBlocks(token: string) {
  return api<{ userIds: string[] }>('/blocks', { token });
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

// Settings → Notifications (saved on the account)
export function getNotificationSettings(token: string) {
  return api<{ settings: NotificationSettings }>('/notifications/settings', {
    token,
  });
}

// only the switches that change; answers with all of them
export function updateNotificationSettings(
  token: string,
  changes: NotificationSettingsUpdate,
) {
  return api<{ settings: NotificationSettings }>('/notifications/settings', {
    method: 'PUT',
    token,
    body: changes,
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

export function blockUser(token: string, userId: string) {
  return api<void>(`/blocks/${userId}`, { method: 'PUT', token });
}

export function unblockUser(token: string, userId: string) {
  return api<void>(`/blocks/${userId}`, { method: 'DELETE', token });
}

export function getUnreadCount(token: string) {
  return api<UnreadCountResponse>('/notifications/unread-count', {
    token,
  });
}

export function getNotifications(token: string, before?: string) {
  const params = new URLSearchParams(before ? { before } : {}).toString();
  const query = params ? `?${params}` : '';
  return api<NotificationsPage>(`/notifications${query}`, { token });
}

export function markNotificationsRead(token: string, upTo: string) {
  return api<{ count: number }>('/notifications/read', {
    method: 'POST',
    token,
    body: { upTo },
  });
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
