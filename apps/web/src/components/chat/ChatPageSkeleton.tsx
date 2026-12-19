import { Skeleton } from '@/components/ui/Skeleton';
import { ConversationListSkeleton } from './sidebar/ConversationListSkeleton';

// The chat page while login is being checked: its outline (sidebar with
// your name, search, filters, chats and the tabs; the empty chat area), in
// the same sizes as the real one, so the page fills in instead of jumping
// from a spinner to a full layout
export function ChatPageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="flex h-screen">
      <aside
        aria-hidden="true"
        className="flex w-80 shrink-0 flex-col border-r border-zinc-200 bg-white"
      >
        {/* SidebarHeader: your name and @username, "Log out" */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
          <span className="flex flex-col gap-1.5 py-0.5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3 w-16" />
          </span>
          <Skeleton className="h-7 w-16 rounded-md" />
        </div>

        <div className="flex-1 overflow-hidden p-3">
          {/* ChatSearch: the field and the "new chat" button */}
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 flex-1 rounded-md" />
            <Skeleton className="size-9 rounded-md" />
          </div>
          {/* ChatFilters: the chips */}
          <div className="mt-3 flex gap-2">
            <Skeleton className="h-6 w-12 rounded-full" />
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-6 w-14 rounded-full" />
          </div>
          <div className="mt-3">
            <ConversationListSkeleton />
          </div>
        </div>

        {/* SidebarTabs: Chats, Activity, Settings */}
        <div className="flex shrink-0 border-t border-zinc-200 bg-white">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="flex flex-1 flex-col items-center gap-1 py-2.5"
            >
              <Skeleton className="size-6 rounded-md" />
              <Skeleton className="h-2.5 w-10" />
            </span>
          ))}
        </div>
      </aside>

      {/* no chat is open yet: the chat area stays empty */}
      <main aria-hidden="true" className="flex-1" />
    </div>
  );
}
