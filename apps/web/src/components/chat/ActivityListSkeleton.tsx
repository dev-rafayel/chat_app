import { Skeleton } from '@/components/ui/Skeleton';

// widths of the fake rows' lines: "Name reacted to …" and the preview under
// it. Fixed, so they don't change on every render
const ROWS = [
  ['w-40', 'w-48'],
  ['w-32', 'w-36'],
  ['w-44', 'w-52'],
  ['w-36', 'w-28'],
  ['w-28', 'w-44'],
  ['w-40', 'w-32'],
  ['w-32', 'w-48'],
  ['w-44', 'w-36'],
] as const;

// Activity while it loads: rows shaped like the real ones (avatar, "who did
// what" + time, the preview), so nothing jumps when they arrive. `rows`:
// fewer for "Load more" at the bottom
export function ActivityListSkeleton({
  rows = ROWS.length,
}: {
  rows?: number;
}) {
  return (
    <div role="status" aria-label="Loading activity">
      <ul className="flex flex-col gap-0.5" aria-hidden="true">
        {ROWS.slice(0, rows).map(([action, preview], i) => (
          <li key={i} className="flex items-start gap-3 px-2 py-2.5">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <span className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
              <span className="flex items-center gap-2">
                <Skeleton className={`h-3.5 ${action}`} />
                <Skeleton className="ml-auto h-3 w-10" />
              </span>
              <Skeleton className={`h-3.5 ${preview}`} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
