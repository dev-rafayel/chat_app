import { Skeleton } from '@/components/ui/Skeleton';

// name / preview widths of the fake rows: fixed, so they don't change on
// every render (and look like different chats, not a grid)
const ROWS = [
  ['w-28', 'w-40'],
  ['w-20', 'w-32'],
  ['w-32', 'w-44'],
  ['w-24', 'w-28'],
  ['w-28', 'w-36'],
  ['w-16', 'w-40'],
  ['w-24', 'w-44'],
  ['w-32', 'w-28'],
  ['w-20', 'w-36'],
  ['w-28', 'w-32'],
  ['w-24', 'w-40'],
  ['w-16', 'w-28'],
] as const;

// The chat list while it loads: rows shaped like ConversationList's (avatar,
// name, preview, time on the right), so nothing jumps when the real ones arrive
export function ConversationListSkeleton() {
  return (
    <div role="status" aria-label="Loading chats">
      <ul className="flex flex-col" aria-hidden="true">
        {ROWS.map(([name, preview], i) => (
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
