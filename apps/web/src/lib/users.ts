import { DELETED_ACCOUNT_TEXT } from '@/constants';

// What to call a user: their chosen display name, or the username until they
// pick one (display names are set on the welcome screen after first sign-in).
// A deleted account: "Deleted account".
export function nameOf(user: {
  displayName: string | null;
  username: string;
  deleted?: boolean;
}) {
  if (user.deleted) return DELETED_ACCOUNT_TEXT;
  return user.displayName ?? user.username;
}

// the same, for someone who may be unknown (not in the chat list, deleted)
export function nameOrSomeone(
  user: { displayName: string | null; username: string } | null | undefined,
) {
  return user ? nameOf(user) : 'Someone';
}

// Does this user match what was typed in the chat search? Case-insensitive,
// anywhere in the display name or the username ("@ar" works too).
export function matchesSearch(
  user: { displayName: string | null; username: string },
  query: string,
) {
  const q = query.trim().replace(/^@/, '').toLowerCase();
  if (!q) return true;
  return (
    nameOf(user).toLowerCase().includes(q) ||
    user.username.toLowerCase().includes(q)
  );
}

// The status line while people type: "Ann is typing…",
// "Ann and Bob are typing…", "3 people are typing…". [] = nobody: ''
export function typingText(names: string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return `${names[0]} is typing…`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`;
  return `${names.length} people are typing…`;
}
