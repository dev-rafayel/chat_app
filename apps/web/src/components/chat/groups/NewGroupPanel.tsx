'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthProvider';
import { createGroup } from '@/lib/api';
import { getErrorMessage } from '@/lib/formErrors';
import { errorContext, logger } from '@/lib/logger';
import type { NewGroupPanelProps } from './types';
import { GROUP_MEMBERS_MAX, GROUP_TITLE_MAX } from './constants';
import { PeoplePicker } from './PeoplePicker';
import { fieldClass, primaryButtonClass } from '@/components/ui/styles';

// "New group": a title, and members picked from the people you already have
// direct chats with. Nobody else can be added here: to add someone new,
// start a chat with them first (New chat finds people by phone).
// Replaces the chat list in the sidebar while open; ← goes back.
export function NewGroupPanel({
  contacts,
  onCreated,
  onClose,
}: NewGroupPanelProps) {
  const { accessToken } = useAuth();
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canCreate = title.trim() !== '' && picked.size > 0 && !creating;

  function toggle(userId: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!accessToken || !canCreate) return;

    setCreating(true);
    setError(null);
    try {
      const { conversation } = await createGroup(accessToken, {
        title: title.trim(),
        memberIds: [...picked],
      });
      if (conversation.type !== 'group') throw new Error('not a group');
      // ids and a count only: the title is the user's own text
      logger.info('group created', {
        conversationId: conversation.id,
        members: picked.size,
      });
      onCreated(conversation);
    } catch (err) {
      logger.warn('group create failed', errorContext(err));
      setError(getErrorMessage(err));
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* like New chat's: ← on the left, the title in the middle */}
      <div className="relative flex items-center justify-center pt-1">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to chats"
          className="absolute left-0 flex size-9 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-fill hover:text-fg"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <h2 className="text-[15px] font-semibold">New group</h2>
      </div>

      <form onSubmit={handleCreate} className="flex flex-col gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={GROUP_TITLE_MAX}
          placeholder="Group name"
          aria-label="Group name"
          autoFocus
          className={fieldClass}
        />

        <PeoplePicker
          people={contacts}
          picked={picked}
          onToggle={toggle}
          // you are one of the members too
          max={GROUP_MEMBERS_MAX - 1}
          emptyText="No chats yet: start a chat in New chat first."
        />

        {error && <p className="px-1 text-sm text-danger">{error}</p>}

        <button
          type="submit"
          disabled={!canCreate}
          className={`h-11 ${primaryButtonClass}`}
        >
          {creating ? 'Creating…' : 'Create group'}
        </button>
      </form>
    </div>
  );
}
