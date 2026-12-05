// Redis hash per user: field = gateway pod id, value = open sockets on that pod.
// The key exists while the user is online on at least one pod.
export function presenceKey(userId: string): string {
  return `presence:${userId}`;
}
