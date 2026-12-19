import type { PanelHeaderProps } from '../types';

// The top bar of a panel on the right (Profile, Favorites): title and ×
export function PanelHeader({ title, onClose }: PanelHeaderProps) {
  return (
    <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
      <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
      <button
        type="button"
        onClick={onClose}
        aria-label={`Close ${title.toLowerCase()}`}
        className="rounded-md px-2 py-1 text-lg leading-none text-zinc-500 hover:bg-zinc-100"
      >
        ×
      </button>
    </header>
  );
}
