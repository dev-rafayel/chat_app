// What to call a user: their chosen display name, or the username until they
// pick one (display names are set on the welcome screen after first sign-in).
export function nameOf(user: { displayName: string | null; username: string }) {
  return user.displayName ?? user.username;
}
