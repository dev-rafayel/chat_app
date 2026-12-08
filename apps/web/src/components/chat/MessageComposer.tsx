import { useState, type KeyboardEvent, type SubmitEvent } from 'react';
import type { MessageComposerProps } from './types';

export function MessageComposer({
  onSend,
  onTyping,
  editing,
  onEdit,
  onCancelEdit,
  disabled,
}: MessageComposerProps) {
  const [draft, setDraft] = useState(editing?.body ?? '');

  const body = draft.trim();

  function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault(); // stop the browser from reloading the page
    if (!body || disabled) return;

    if (editing) {
      // unchanged text so nothing to save
      if (body === editing.body) onCancelEdit?.();
      else onEdit?.(editing.id, body);
      return;
    }

    onSend(body);
    setDraft('');
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape' && editing) onCancelEdit?.();
  }

  return (
    <div className="border-t border-zinc-200 bg-white">
      {editing && (
        <div className="flex items-center justify-between px-4 pt-2 text-xs text-zinc-500">
          <span className="truncate">
            Editing: <span className="text-zinc-700">{editing.body}</span>
          </span>
          <button
            type="button"
            onClick={onCancelEdit}
            aria-label="Cancel editing"
            className="ml-2 shrink-0 cursor-pointer px-1 text-zinc-500 hover:text-zinc-900"
          >
            ✕
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2 px-4 py-3">
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            // "typing…" means a NEW message is coming: not while editing
            if (!editing && e.target.value.trim()) onTyping?.();
          }}
          onKeyDown={handleKeyDown}
          autoFocus={!!editing}
          placeholder="Message"
          aria-label="Message"
          className="flex-1 rounded-md border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
        />
        <button
          type="submit"
          disabled={disabled || !body}
          className="cursor-pointer rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {editing ? 'Save' : 'Send'}
        </button>
      </form>
    </div>
  );
}
