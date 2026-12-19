import { ACCOUNT_DELETED_BAR_TEXT } from './constants';

// In place of the composer in a 1:1 chat whose other person deleted their
// account: nothing can be sent there anymore (the server refuses too)
export function AccountDeletedBar() {
  return (
    <div className="flex items-center justify-center border-t border-zinc-200 bg-zinc-50 px-6 py-4 text-sm text-zinc-600">
      {ACCOUNT_DELETED_BAR_TEXT}
    </div>
  );
}
