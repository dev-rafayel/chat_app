import { Skeleton } from '@/components/ui/Skeleton';

// fake bubbles, oldest first: whose side (mine = right) and how wide/tall.
// Fixed, so they look like a conversation and don't change on re-render
const BUBBLES = [
  { mine: false, size: 'h-9 w-40' },
  { mine: true, size: 'h-9 w-28' },
  { mine: true, size: 'h-14 w-60' },
  { mine: false, size: 'h-9 w-48' },
  { mine: false, size: 'h-9 w-32' },
  { mine: true, size: 'h-9 w-56' },
  { mine: false, size: 'h-14 w-64' },
  { mine: false, size: 'h-9 w-20' },
  { mine: true, size: 'h-9 w-36' },
  { mine: false, size: 'h-9 w-52' },
  { mine: true, size: 'h-9 w-24' },
  { mine: true, size: 'h-9 w-40' },
] as const;

// An opened chat while its messages load. Laid out like MessageList (same
// padding and gap, bubbles at the bottom), so the real ones replace it in
// place instead of an empty "No messages yet" first. On a short screen the
// oldest bubbles are cut off at the top (overflow-hidden), like a chat
// that's scrolled to the bottom
export function MessageListSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading messages"
      className="flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-hidden px-6 py-4"
    >
      {BUBBLES.map(({ mine, size }, i) => (
        <Skeleton
          key={i}
          className={`rounded-2xl ${size} ${mine ? 'self-end' : 'self-start'}`}
        />
      ))}
    </div>
  );
}
