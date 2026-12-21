'use client';

import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import type { DialogButtonProps, DialogProps } from './types';

// A small modal: the browser's own <dialog> opened with showModal(). That
// gives us for free: it sits above everything, the page behind can't be
// clicked or tabbed into, and Escape fires "cancel". Rendered = open; the
// parent closes it by not rendering it (onClose tells it to).
// Escape or a click on the dark backdrop: onClose. Focus starts on the
// button marked `autoFocus` (else the first one), and goes back where it was.
// It fades and grows in (.modal-in in globals.css).
export function Dialog({ title, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const before = document.activeElement as HTMLElement | null;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      if (dialog.open) dialog.close();
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  // keep Escape from closing it by itself: the parent decides (it may want
  // to stop rendering it, which is what really closes it)
  useEffect(() => {
    const dialog = ref.current;
    const onCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    dialog?.addEventListener('cancel', onCancel);
    return () => dialog?.removeEventListener('cancel', onCancel);
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // a click on the backdrop lands on the <dialog> itself (the content
      // is inside the padded div, so clicks there have another target)
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      // m-auto: Tailwind's reset removes the browser's centering
      className="modal-in m-auto w-[22rem] max-w-[calc(100vw-2rem)] rounded-3xl bg-dialog p-0 text-fg shadow-2xl ring-1 ring-dialog-line backdrop:bg-black/50"
    >
      <div className="px-5 pt-6 pb-5">
        <h2 id={titleId} className="text-center text-lg font-semibold">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}

// one of the big round buttons in a dialog's bottom row (they share it
// equally). primary uses the green of your own messages
export function DialogButton({
  onClick,
  children,
  variant = 'secondary',
  autoFocus = false,
}: DialogButtonProps) {
  const look = {
    primary: 'bg-bubble-mine text-white hover:brightness-110',
    secondary: 'text-secondary ring-1 ring-dialog-line hover:bg-fg/5',
  }[variant];
  return (
    <button
      type="button"
      onClick={onClick}
      data-autofocus={autoFocus || undefined}
      className={`flex-1 cursor-pointer rounded-2xl px-4 py-3 text-base font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-accent ${look}`}
    >
      {children}
    </button>
  );
}
