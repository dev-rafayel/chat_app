import { AlertIcon, RetryIcon } from '../chat/icons/LineIcons';
import { LOAD_ERROR_TEXTS } from './constants';
import type { LoadErrorProps } from './types';

// In place of content that couldn't be loaded (messages, the chat list,
// Activity): what happened, and Try again. A request that takes too long
// ends up here too (LOAD_TIMEOUT_MS)
export function LoadError({ title, onRetry, compact = false }: LoadErrorProps) {
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center gap-4 px-6 text-center ${
        compact ? 'py-10' : 'flex-1'
      }`}
    >
      <span
        className={`modal-in flex items-center justify-center rounded-full bg-danger-soft text-danger ${
          compact ? 'size-12' : 'size-14'
        }`}
      >
        <AlertIcon className={compact ? 'size-6' : 'size-7'} />
      </span>
      <span className="flex max-w-72 flex-col gap-1">
        <span className={`font-semibold ${compact ? 'text-sm' : 'text-base'}`}>
          {title}
        </span>
        <span className={`text-muted ${compact ? 'text-xs' : 'text-sm'}`}>
          {LOAD_ERROR_TEXTS.body}
        </span>
      </span>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white transition-transform hover:bg-accent-hover active:scale-[0.98]"
      >
        <RetryIcon className="size-4" />
        {LOAD_ERROR_TEXTS.retry}
      </button>
    </div>
  );
}
