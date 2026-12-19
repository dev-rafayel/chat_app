import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type SubmitEvent,
} from 'react';
import { usePopover } from '@/lib/hooks/conversation/usePopover';
import type { MessageComposerProps } from './types';
import { MENTION_SUGGESTIONS_MAX } from './constants';
import { mentionAtCursor, suggestMentions } from '@/lib/messages/mentions';
import { EmojiPickerPanel } from './EmojiPickerPanel';
import { SmileyIcon } from '../icons/SmileyIcon';
import type { Mentionable } from '@/lib/types';

export function MessageComposer({
  onSend,
  onTyping,
  editing,
  onEdit,
  onCancelEdit,
  replyingTo,
  onCancelReply,
  mentionable,
  disabled,
}: MessageComposerProps) {
  const [draft, setDraft] = useState(editing?.body ?? '');
  const inputRef = useRef<HTMLInputElement>(null);
  const {
    open: pickerOpen,
    setOpen: setPickerOpen,
    wrapperRef: pickerWrapperRef,
    buttonRef: pickerButtonRef,
  } = usePopover();

  const body = draft.trim();

  // typing "@an": who to suggest, and which row the arrow keys are on
  const [mention, setMention] = useState<{
    start: number; // where the @ is
    query: string; // what follows it
  } | null>(null);
  const [pick, setPick] = useState(0);
  const suggestions =
    mention && mentionable
      ? suggestMentions(mentionable, mention.query, MENTION_SUGGESTIONS_MAX)
      : [];
  const suggesting = suggestions.length > 0;

  // the text or the cursor changed: is an @mention being typed there?
  function updateMention(text: string, cursor: number | null) {
    const next = mentionable
      ? mentionAtCursor(text, cursor ?? text.length)
      : null;
    if (next?.query !== mention?.query || next?.start !== mention?.start) {
      setPick(0);
    }
    setMention(next);
  }

  // "@an" -> "@ann " (the cursor after the space)
  function chooseMention(person: Mentionable) {
    const input = inputRef.current;
    if (!mention || !input) return;
    const end = input.selectionStart ?? draft.length;
    const inserted = `@${person.username} `;
    setDraft(draft.slice(0, mention.start) + inserted + draft.slice(end));
    setMention(null);
    requestAnimationFrame(() => {
      const cursor = mention.start + inserted.length;
      input.focus();
      input.setSelectionRange(cursor, cursor);
    });
  }

  // "Reply" was pressed: start typing right away (the draft is kept)
  const replyId = replyingTo?.id;
  useEffect(() => {
    if (replyId) inputRef.current?.focus();
  }, [replyId]);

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
    setMention(null);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // the @ list is open: arrows move, Enter / Tab pick, Escape closes it
    if (suggesting) {
      const n = suggestions.length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); // not the cursor
        setPick((pick + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault(); // not sending, not leaving the input
        chooseMention(suggestions[Math.min(pick, n - 1)]!);
        return;
      }
      if (e.key === 'Escape') {
        setMention(null);
        return;
      }
    }
    // with the emoji picker open, Escape only closes the picker
    if (e.key !== 'Escape' || pickerOpen) return;
    if (editing) onCancelEdit?.();
    else if (replyingTo) onCancelReply?.();
  }

  // Puts the emoji where the cursor is (replacing selected text), then
  // moves the cursor after it. The picker stays open: you can add several.
  function insertEmoji(picked: string) {
    const input = inputRef.current;
    const start = input?.selectionStart ?? draft.length;
    const end = input?.selectionEnd ?? draft.length;
    setDraft(draft.slice(0, start) + picked + draft.slice(end));
    if (!editing) onTyping?.();

    // after React has put the new text in the input
    requestAnimationFrame(() => {
      const cursor = start + picked.length;
      input?.focus();
      input?.setSelectionRange(cursor, cursor);
    });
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

      {replyingTo && !editing && (
        <div className="flex items-center justify-between px-4 pt-2 text-xs text-zinc-500">
          <span className="truncate">
            Replying to{' '}
            <span className="font-medium text-zinc-700">{replyingTo.name}</span>
            : <span className="text-zinc-700">{replyingTo.body}</span>
          </span>
          <button
            type="button"
            onClick={onCancelReply}
            aria-label="Cancel reply"
            className="ml-2 shrink-0 cursor-pointer px-1 text-zinc-500 hover:text-zinc-900"
          >
            ✕
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2 px-4 py-3">
        {/* the input with the emoji button inside it, at its right edge */}
        <div ref={pickerWrapperRef} className="relative flex flex-1">
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              updateMention(e.target.value, e.target.selectionStart);
              // "typing…" means a NEW message is coming: not while editing
              if (!editing && e.target.value.trim()) onTyping?.();
            }}
            onKeyDown={handleKeyDown}
            // the cursor moved (click, arrow keys): maybe into or out of a mention
            onSelect={(e) =>
              updateMention(
                e.currentTarget.value,
                e.currentTarget.selectionStart,
              )
            }
            onBlur={() => setMention(null)}
            // in a group it's a combobox: typing @ opens a list of people
            role={mentionable ? 'combobox' : undefined}
            aria-autocomplete={mentionable ? 'list' : undefined}
            aria-expanded={mentionable ? suggesting : undefined}
            aria-controls={suggesting ? 'mention-suggestions' : undefined}
            aria-activedescendant={
              suggesting ? `mention-${suggestions[pick]?.id}` : undefined
            }
            autoFocus={!!editing}
            placeholder="Message"
            aria-label="Message"
            // pr-11: room for the button, so text never runs under it
            className="flex-1 rounded-md border border-zinc-300 py-2 pl-3 pr-11 text-sm outline-none focus:border-zinc-900"
          />
          <button
            ref={pickerButtonRef}
            type="button"
            onClick={() => setPickerOpen(!pickerOpen)}
            aria-label="Add emoji"
            aria-haspopup="dialog"
            aria-expanded={pickerOpen}
            className={`absolute inset-y-1 right-1 flex w-8 cursor-pointer items-center justify-center rounded text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-800 ${
              pickerOpen ? 'bg-zinc-100 text-zinc-800' : ''
            }`}
          >
            <SmileyIcon className="h-5 w-5" />
          </button>

          {suggesting && (
            <ul
              id="mention-suggestions"
              role="listbox"
              aria-label="People to mention"
              className="absolute bottom-full left-0 z-20 mb-2 w-64 overflow-hidden rounded-md bg-white py-1 shadow-lg ring-1 ring-zinc-200"
            >
              {suggestions.map((person, i) => (
                <li
                  key={person.id}
                  id={`mention-${person.id}`}
                  role="option"
                  aria-selected={i === pick}
                  // mousedown, not click: the input keeps focus (blur would
                  // close the list before the click lands)
                  onMouseDown={(e) => {
                    e.preventDefault();
                    chooseMention(person);
                  }}
                  onMouseEnter={() => setPick(i)}
                  className={`flex cursor-pointer items-baseline gap-2 px-3 py-1.5 text-sm ${
                    i === pick ? 'bg-zinc-100' : ''
                  }`}
                >
                  <span className="truncate font-medium text-zinc-900">
                    {person.name}
                  </span>
                  <span className="shrink-0 text-xs text-zinc-500">
                    @{person.username}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {pickerOpen && (
            <div
              role="dialog"
              aria-label="Choose an emoji"
              className="absolute bottom-full right-0 z-20 mb-2"
            >
              <EmojiPickerPanel onPick={insertEmoji} />
            </div>
          )}
        </div>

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
