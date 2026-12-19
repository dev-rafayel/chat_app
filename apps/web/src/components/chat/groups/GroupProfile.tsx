'use client';

import { useRef, useState } from 'react';
import type { GroupProfileProps } from './types';
import { GROUP_TITLE_MAX, REMOVE_GROUP_PHOTO_CONFIRM_TEXT } from './constants';
import { Avatar } from '../common/Avatar';

// The top of the group info dialog: the photo, the name and the member
// count. Admins can change the photo (a click on it) and rename (✎)
export function GroupProfile({
  conversation,
  isAdmin,
  busy,
  run,
  clearError,
  actions,
}: GroupProfileProps) {
  // the title being typed (admin, after ✎), or null: not renaming
  const [draftTitle, setDraftTitle] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const avatar = (
    <Avatar
      name={conversation.title}
      size="lg"
      group
      src={conversation.avatarUrl}
    />
  );

  async function handleRename() {
    const title = draftTitle?.trim() ?? '';
    if (!title || title === conversation.title) {
      setDraftTitle(null); // empty or unchanged: nothing to save
      return;
    }
    const ok = await run(
      'rename',
      () => actions.onRename(title),
      "Couldn't rename the group. Try again.",
    );
    if (ok) setDraftTitle(null);
  }

  function handlePhotoPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // the same file again fires onChange again
    if (!file) return;
    void run(
      'photo',
      () => actions.onChangePhoto(file),
      "Couldn't change the photo. Try again.",
    );
  }

  function handleRemovePhoto() {
    if (!window.confirm(REMOVE_GROUP_PHOTO_CONFIRM_TEXT)) return;
    void run(
      'photo',
      actions.onRemovePhoto,
      "Couldn't remove the photo. Try again.",
    );
  }

  return (
    <div className="flex flex-col items-center gap-1 px-4 pb-4 text-center">
      {isAdmin ? (
        // admins: the photo is a button that picks a new one
        <>
          <button
            type="button"
            onClick={() => photoInput.current?.click()}
            disabled={busy !== null}
            aria-label="Change group photo"
            title="Change group photo"
            className={`mb-1 cursor-pointer rounded-full transition-opacity hover:opacity-90 ${
              busy === 'photo' ? 'opacity-50' : ''
            }`}
          >
            {avatar}
          </button>
          <input
            ref={photoInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handlePhotoPicked}
          />
          <span className="mb-1 flex gap-1 text-xs">
            <button
              type="button"
              onClick={() => photoInput.current?.click()}
              disabled={busy !== null}
              className="cursor-pointer rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
            >
              {busy === 'photo'
                ? 'Saving…'
                : conversation.avatarUrl
                  ? 'Change photo'
                  : 'Add photo'}
            </button>
            {conversation.avatarUrl && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                disabled={busy !== null}
                className="cursor-pointer rounded-md px-2 py-1 font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                Remove
              </button>
            )}
          </span>
        </>
      ) : (
        <span className="mb-1">{avatar}</span>
      )}
      {draftTitle !== null ? (
        <form
          className="flex w-full max-w-xs items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void handleRename();
          }}
        >
          <input
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onKeyDown={(e) => {
              // Escape cancels the rename, not the whole dialog
              if (e.key === 'Escape') {
                e.stopPropagation();
                setDraftTitle(null);
              }
            }}
            maxLength={GROUP_TITLE_MAX}
            aria-label="Group name"
            autoFocus
            className="min-w-0 flex-1 rounded-md border border-zinc-300 px-2 py-1 text-center text-sm font-semibold outline-none focus:border-zinc-900"
          />
          <button
            type="submit"
            disabled={busy !== null}
            className="cursor-pointer rounded-md bg-zinc-900 px-3 py-1 text-xs font-medium text-white disabled:opacity-40"
          >
            {busy === 'rename' ? 'Saving…' : 'Save'}
          </button>
        </form>
      ) : (
        <div className="flex max-w-full items-center gap-1">
          <h3 className="truncate text-base font-semibold text-zinc-900">
            {conversation.title}
          </h3>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                clearError();
                setDraftTitle(conversation.title);
              }}
              aria-label="Rename group"
              title="Rename group"
              className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
            >
              ✎
            </button>
          )}
        </div>
      )}
      <p className="text-xs text-zinc-500">
        {conversation.removed
          ? 'Not a member'
          : `${conversation.memberIds.length} members`}
      </p>
    </div>
  );
}
