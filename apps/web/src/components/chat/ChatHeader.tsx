import type { ChatHeaderProps } from './types';
import { nameOf } from '@/lib/users';

// top of the open chat: who you're talking to
export function ChatHeader({ user, typing, online }: ChatHeaderProps) {
  return (
    <header className="border-b border-zinc-200 bg-white px-6 py-3">
      <span className="flex flex-col">
        <span className="text-sm font-semibold">{nameOf(user)}</span>
        <span className="text-xs text-zinc-500">
          {/* typing… beats online, online beats @username */}
          {typing ? 'typing…' : online ? 'online' : `@${user.username}`}
        </span>
      </span>
    </header>
  );
}
