import { Skeleton } from '@/components/ui/Skeleton';
import { ACTIVITY_SKELETON_ROWS } from './constants';

// Activity while it loads: rows shaped like the real ones (avatar, "who did
// what" + time, the preview), so nothing jumps when they arrive. `rows`:
// fewer for "Load more" at the bottom
export function ActivityListSkeleton({
  rows = ACTIVITY_SKELETON_ROWS.length,
}: {
  rows?: number;
}) {
  return (
    <div role="status" aria-label="Loading activity">
      <ul className="flex flex-col gap-0.5" aria-hidden="true">
        {ACTIVITY_SKELETON_ROWS.slice(0, rows).map(([action, preview], i) => (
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
