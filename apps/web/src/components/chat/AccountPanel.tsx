import { PanelHeader } from './PanelHeader';
import type { AccountPanelProps } from './types';

// Settings → Account, on the right side: for now only Log out.
export function AccountPanel({ onLogout, onClose }: AccountPanelProps) {
  return (
    <div className="flex flex-1 flex-col">
      <PanelHeader title="Account" onClose={onClose} />

      <div className="flex-1 overflow-y-auto p-4">
        {/* red: it ends the session, it doesn't open anything */}
        <button
          type="button"
          onClick={onLogout}
          className="mx-auto flex w-full max-w-md rounded-lg border border-zinc-200 px-4 py-3 text-left text-sm font-medium text-red-600 hover:bg-red-50"
        >
          Log out
        </button>
      </div>
    </div>
  );
}
