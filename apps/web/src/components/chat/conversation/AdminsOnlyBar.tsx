import { ADMINS_ONLY_BAR_TEXT } from '@/constants';

// In place of the composer in a group where only admins can send, for the
// members who aren't one. They can still read, react and see pins
export function AdminsOnlyBar() {
  return (
    <div className="flex items-center justify-center border-t border-zinc-200 bg-zinc-50 px-6 py-4 text-sm text-zinc-600">
      {ADMINS_ONLY_BAR_TEXT}
    </div>
  );
}
