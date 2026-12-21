import { AlertIcon, CloseIcon } from '../chat/icons/LineIcons';
import type { ErrorNoticeProps } from './types';

// A soft red notice with a ✕: something didn't work, nothing to do here
// but read it (e.g. "Couldn't open a chat with Ann")
export function ErrorNotice({ text, onDismiss }: ErrorNoticeProps) {
  return (
    <div
      role="alert"
      className="menu-in flex items-start gap-2.5 rounded-xl bg-danger-soft py-2.5 pr-2 pl-3 text-danger"
    >
      <AlertIcon className="mt-px size-4 shrink-0" />
      <p className="min-w-0 flex-1 text-[13px] leading-5">{text}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-danger/10"
      >
        <CloseIcon className="size-3.5" />
      </button>
    </div>
  );
}
