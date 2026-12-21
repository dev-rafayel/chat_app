import { Skeleton } from '@/components/ui/Skeleton';
import { ConversationListSkeleton } from './sidebar/ConversationListSkeleton';

// The chat page while login is being checked: its outline (sidebar with
// "… Chats", search, filters, chats and the tabs; the empty chat area), in
// the same sizes as the real one, so the page fills in instead of jumping
// from a spinner to a full layout
export function ChatPageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="flex h-dvh">
      <aside
        aria-hidden="true"
        // phones: the whole width (the chat area isn't shown); md: 384 px
        className="flex w-full shrink-0 flex-col border-line bg-surface md:w-96 md:border-r"
      >
        {/* ChatsHeader: "…" and the title */}
        <div className="relative flex h-11 items-center justify-center px-3">
          <Skeleton className="absolute left-3 size-7 rounded-full" />
          <Skeleton className="h-4 w-12" />
        </div>
        <div className="flex-1 overflow-hidden px-3 pb-3">
          {/* ChatSearch: the field and the "new chat" button */}
          <div className="flex items-center gap-2">
            <Skeleton className="h-11 flex-1 rounded-xl" />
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
        <div className="flex shrink-0 border-t border-line bg-surface">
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
