import type { UserLabelProps } from './types';
import { nameOf } from '@/lib/users';

// bold display name with a gray @username under it
export function UserLabel({ user }: UserLabelProps) {
  return (
    <span className="flex flex-col items-start">
      <span className="text-sm font-semibold">{nameOf(user)}</span>
      <span className="text-xs text-muted">@{user.username}</span>
    </span>
  );
}
