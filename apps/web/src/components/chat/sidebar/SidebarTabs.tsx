import { BellIcon } from '../icons/BellIcon';
import type { SidebarTab } from '../types';
import type { SidebarTabsProps } from './types';

// Two chat bubbles; filled when the tab is active
function ChatsIcon({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill={active ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z" />
      <path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1" />
    </svg>
  );
}

// A gear
function SettingsIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

const tabs: { id: SidebarTab; label: string }[] = [
  { id: 'chats', label: 'Chats' },
  { id: 'activity', label: 'Activity' },
  { id: 'settings', label: 'Settings' },
];

// The bar at the bottom of the sidebar: switches what the sidebar shows
export function SidebarTabs({ active, onChange, counts }: SidebarTabsProps) {
  return (
    <nav
      aria-label="Sections"
      className="flex shrink-0 border-t border-line bg-surface"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        const count = counts[tab.id] ?? 0;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`flex flex-1 cursor-pointer flex-col items-center gap-1 py-2.5 text-xs font-medium transition-colors ${
              isActive ? 'text-fg' : 'text-faint hover:text-secondary'
            }`}
          >
            <span className="relative">
              {tab.id === 'chats' && <ChatsIcon active={isActive} />}
              {tab.id === 'activity' && <BellIcon className="h-6 w-6" />}
              {tab.id === 'settings' && <SettingsIcon />}
              {count > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 left-3.5 h-[18px] min-w-[18px] rounded-full bg-danger px-1 text-center text-[10px] leading-[18px] font-semibold text-white"
                >
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </span>
            {tab.label}
            {count > 0 && (
              <span className="sr-only">
                , {count}{' '}
                {tab.id === 'chats' ? 'with unread messages' : 'unread'}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
