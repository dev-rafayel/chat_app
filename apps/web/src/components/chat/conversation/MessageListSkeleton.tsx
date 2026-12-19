import { Skeleton } from '@/components/ui/Skeleton';
import { MESSAGE_SKELETON_BUBBLES } from './constants';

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
      {MESSAGE_SKELETON_BUBBLES.map(({ mine, size }, i) => (
        <Skeleton
          key={i}
          className={`rounded-2xl ${size} ${mine ? 'self-end' : 'self-start'}`}
        />
      ))}
    </div>
  );
}
