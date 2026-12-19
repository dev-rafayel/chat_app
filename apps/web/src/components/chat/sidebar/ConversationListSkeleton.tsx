import { Skeleton } from '@/components/ui/Skeleton';
import { CHAT_LIST_SKELETON_ROWS } from './constants';

// The chat list while it loads: rows shaped like ConversationList's (avatar,
// name, preview, time on the right), so nothing jumps when the real ones arrive
export function ConversationListSkeleton() {
  return (
    <div role="status" aria-label="Loading chats">
      <ul className="flex flex-col" aria-hidden="true">
        {CHAT_LIST_SKELETON_ROWS.map(([name, preview], i) => (
          <li key={i} className="flex items-center gap-3 px-3 py-[9px]">
            <Skeleton className="size-[54px] shrink-0 rounded-full" />
            <span className="flex flex-1 flex-col gap-1.5">
              <Skeleton className={`h-3.5 ${name}`} />
              <Skeleton className={`h-3 ${preview}`} />
            </span>
            <Skeleton className="h-3 w-8 self-start" />
          </li>
        ))}
      </ul>
    </div>
  );
}
