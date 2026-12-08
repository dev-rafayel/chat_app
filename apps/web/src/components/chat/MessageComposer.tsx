import { useState, type SubmitEvent } from 'react';
import type { MessageComposerProps } from './types';

export function MessageComposer({
  onSend,
  onTyping,
  disabled,
}: MessageComposerProps) {
  const [draft, setDraft] = useState('');

  const body = draft.trim();

  function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault(); // stop the browser from reloading the page
    if (!body || disabled) return;

    onSend(body);
    setDraft('');
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex gap-2 border-t border-zinc-200 bg-white px-4 py-3"
    >
      <input
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          if (e.target.value.trim()) onTyping?.();
        }}
        placeholder="Message"
        aria-label="Message"
        className="flex-1 rounded-md border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
      />
      <button
        type="submit"
        disabled={disabled || !body}
        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
      >
        Send
      </button>
    </form>
  );
}
