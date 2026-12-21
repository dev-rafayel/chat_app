import { api } from './client';
import type { Conversation } from '../types';
import type { CreateGroupInput, GroupSettingsInput } from '@chat/shared';

// groups: create, members, admins, name, photo and settings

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

// an admin turns "only admins can send" / "only admins can add" on or off;
// every member gets conversation.settings_changed
export function updateGroupSettings(
  token: string,
  conversationId: string,
  settings: GroupSettingsInput,
) {
  return api<{ conversation: Conversation }>(
    `/conversations/${conversationId}/settings`,
    { method: 'PATCH', token, body: settings },
  );
}
