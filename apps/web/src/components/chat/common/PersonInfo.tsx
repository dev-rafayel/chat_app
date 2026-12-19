import { nameOf } from '@/lib/users';
import { Avatar } from './Avatar';
import type { PersonInfoProps } from '../types';

// Avatar, name and a line under it (@username, or `subtitle`) in a row. min-w-0 + truncate: a long name is
// cut with "…" instead of widening the row.
export function PersonInfo({ user, subtitle }: PersonInfoProps) {
  const name = nameOf(user);
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={name} size="md" src={user.avatarUrl} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold text-zinc-900">
          {name}
        </span>
        <span className="truncate text-xs text-zinc-500">
          {subtitle ?? `@${user.username}`}
        </span>
      </span>
    </span>
  );
}
