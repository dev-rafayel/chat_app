import { useState } from 'react';
import { Dialog, DialogButton } from '@/components/ui/Dialog';
import type { DeleteMessageDialogProps } from './types';
import { DELETE_FOR_ME_TEXT } from './constants';
import { CheckIcon } from '../icons/LineIcons';

// "Delete message?" with Cancel / Delete. On your own message a checkbox
// (checked at first) also deletes it for the others: "for me and Alex" in a
// direct chat, "for everyone" in a group. Unchecked, or someone else's
// message: only for you. Cancel has focus first, so a stray Enter deletes
// nothing.
export function DeleteMessageDialog({
  count,
  mine,
  partnerName,
  onDelete,
  onClose,
}: DeleteMessageDialogProps) {
  const [forEveryone, setForEveryone] = useState(true);

  return (
    <Dialog
      title={count > 1 ? `Delete ${count} messages?` : 'Delete message?'}
      onClose={onClose}
    >
      {mine ? (
        // the real checkbox is hidden but still focusable (Space toggles
        // it); the round one is drawn from its state with peer-*
        <label className="mt-4 flex cursor-pointer items-center justify-center gap-3 text-[15px]">
          <input
            type="checkbox"
            checked={forEveryone}
            onChange={(e) => setForEveryone(e.target.checked)}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className="flex size-6 shrink-0 items-center justify-center rounded-full text-white ring-2 ring-line-strong transition-colors peer-checked:bg-bubble-mine peer-checked:ring-bubble-mine peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent [&>svg]:scale-0 [&>svg]:transition-transform peer-checked:[&>svg]:scale-100"
          >
            <CheckIcon />
          </span>
          {partnerName
            ? `Delete for me and ${partnerName}`
            : 'Delete for everyone'}
        </label>
      ) : (
        <p className="mt-2 text-center text-sm text-muted">
          {DELETE_FOR_ME_TEXT(count)}
        </p>
      )}
      <div className="mt-6 flex gap-3">
        <DialogButton onClick={onClose} autoFocus>
          Cancel
        </DialogButton>
        <DialogButton
          variant="primary"
          onClick={() => onDelete(mine && forEveryone ? 'everyone' : 'me')}
        >
          Delete
        </DialogButton>
      </div>
    </Dialog>
  );
}
