import { api } from './client';
import type { SearchUser } from '../types';

// other people: find by phone, names by id, favorites and blocks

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

export function blockUser(token: string, userId: string) {
  return api<void>(`/blocks/${userId}`, { method: 'PUT', token });
}

export function unblockUser(token: string, userId: string) {
  return api<void>(`/blocks/${userId}`, { method: 'DELETE', token });
}
