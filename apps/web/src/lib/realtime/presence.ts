import { formatLastSeen } from './lastSeen';

// Under a person's name: online / last seen … / @username when we don't know
// (they hide it, or weren't seen since the gateway started)
export function presenceText(
  person: { id: string; username: string },
  isOnline: (userId: string) => boolean,
  lastSeen: (userId: string) => string | null | undefined,
): string {
  if (isOnline(person.id)) return 'online';
  const seenAt = lastSeen(person.id);
  return seenAt ? formatLastSeen(seenAt) : `@${person.username}`;
}
