import { UserLabel } from './UserLabel';
import type { ChatHeaderProps } from './types';

// top of the open chat: who you're talking to
export function ChatHeader({ user }: ChatHeaderProps) {
  return (
    <header className="border-b border-zinc-200 bg-white px-6 py-3">
      <UserLabel user={user} />
    </header>
  );
}
