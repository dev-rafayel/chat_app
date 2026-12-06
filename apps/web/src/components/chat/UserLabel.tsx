import type { UserLabelProps } from './types';

// bold display name with a gray @username under it
export function UserLabel({ user }: UserLabelProps) {
  return (
    <span className="flex flex-col items-start">
      <span className="text-sm font-semibold">{user.displayName}</span>
      <span className="text-xs text-zinc-500">@{user.username}</span>
    </span>
  );
}
