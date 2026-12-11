// What to call a user: their chosen display name, or the username until they
// pick one (display names are set on the welcome screen after first sign-in).
export function nameOf(user: { displayName: string | null; username: string }) {
  return user.displayName ?? user.username;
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
