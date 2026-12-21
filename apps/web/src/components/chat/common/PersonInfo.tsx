import { nameOf } from '@/lib/users';
import { Avatar } from './Avatar';
import type { PersonInfoProps } from './types';

// Avatar, name and a line under it (@username, or `subtitle`) in a row. min-w-0 + truncate: a long name is
// cut with "…" instead of widening the row.
export function PersonInfo({ user, subtitle }: PersonInfoProps) {
  const name = nameOf(user);
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar id={user.id} name={name} size="md" src={user.avatarUrl} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold text-fg">{name}</span>
        <span className="truncate text-xs text-muted">
          {subtitle ?? `@${user.username}`}
        </span>
      </span>
    </span>
  );
}
