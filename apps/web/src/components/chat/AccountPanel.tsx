import { AccountDetails } from './AccountDetails';
import { PanelHeader } from './PanelHeader';
import type { AccountPanelProps } from './types';

// Settings → Account, on the right side: username, phone, and Log out.
export function AccountPanel({
  accessToken,
  onLogout,
  onClose,
}: AccountPanelProps) {
  return (
    <div className="flex flex-1 flex-col">
      <PanelHeader title="Account" onClose={onClose} />

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 overflow-y-auto p-4">
        <AccountDetails accessToken={accessToken} />

        {/* red: it ends the session, it doesn't open anything */}
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full rounded-lg border border-zinc-200 px-4 py-3 text-left text-sm font-medium text-red-600 hover:bg-red-50"
        >
          Log out
        </button>
      </div>
    </div>
  );
}
