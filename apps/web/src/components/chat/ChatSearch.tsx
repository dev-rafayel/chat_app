import type { ChatSearchProps } from './types';

// Filters your own chats by name or @username. Nothing is sent to the server:
// the page filters the chat list it already has. (New people are found by
// phone number, in the "New chat" panel.)
export function ChatSearch({ query, onQueryChange }: ChatSearchProps) {
  return (
    <input
      type="search"
      value={query}
      onChange={(e) => onQueryChange(e.target.value)}
      placeholder="Search chats…"
      aria-label="Search chats"
      className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
    />
  );
}
