import { UserLabel } from '../common/UserLabel';
import type { SidebarHeaderProps } from '../types';

// top of the sidebar: who is logged in, and the Log out button
export function SidebarHeader({ user, onLogout }: SidebarHeaderProps) {
  return (
    <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
      <UserLabel user={user} />
      <button
        type="button"
        onClick={onLogout}
        className="rounded-md px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100"
      >
        Log out
      </button>
    </header>
  );
}
