'use client';

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
} from 'react';
import { createPortal, flushSync } from 'react-dom';
import type { ContextMenuItemProps, ContextMenuProps } from './types';

// px kept between the menu and the window's edge
const EDGE = 8;

// lets an item close the menu without passing onClose to every item
const CloseContext = createContext<() => void>(() => {});

// A menu opened at a point (a right-click). Rendered into <body>, so no
// parent's overflow or transform can cut it off or move it. Closes on: a
// click outside, Escape, scrolling (it would point at the wrong place),
// resizing, or leaving the window. Focus moves into it, and goes back where
// it was when it closes. ↑ ↓ ← → Home End move between its items.
export function ContextMenu({
  x,
  y,
  label,
  onClose,
  children,
}: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  // the latest onClose, for the listeners below (set up once)
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  // where it opens: at the point, moved left / up if it would go past the
  // window's edge. Runs after every render (the content can change size,
  // e.g. the emoji picker replacing the items) and sets the style directly,
  // so there's no state update and no extra render.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const left = Math.max(EDGE, Math.min(x, window.innerWidth - width - EDGE));
    const top = Math.max(EDGE, Math.min(y, window.innerHeight - height - EDGE));
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    // it grows in from the clicked point, also when moved to fit (.menu-in)
    el.style.transformOrigin = `${x - left}px ${y - top}px`;
  });

  useEffect(() => {
    const el = ref.current;
    // where focus was (the message), to put it back on close, and whether it
    // showed its focus ring then: only if you got there with the keyboard
    // (Tab), not with a right-click
    const before = document.activeElement as HTMLElement | null;
    const ringBefore = !!before?.matches(':focus-visible');
    el?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    const close = () => onCloseRef.current();
    const outside = (e: Event) => {
      if (!el?.contains(e.target as Node)) close();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', onKey);
    // capture: scrolling any element (the message list) fires here, but not
    // scrolling inside the menu itself (the emoji list)
    document.addEventListener('scroll', outside, true);
    window.addEventListener('resize', close);
    window.addEventListener('blur', close);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('scroll', outside, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('blur', close);
      // still in the page (not deleted meanwhile): focus it again. Closed
      // with Escape the browser would count that as keyboard use and draw
      // the ring; it only comes back if it was there before
      if (before?.isConnected)
        before.focus({
          preventScroll: true,
          focusVisible: ringBefore,
        } as FocusOptions);
    };
  }, []);

  // arrow keys between the items. Only when an item has focus: inside the
  // emoji picker the arrows belong to the picker
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    if (target.getAttribute('role') !== 'menuitem') return;
    const items = [
      ...e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ];
    const i = items.indexOf(target);
    const next = {
      ArrowDown: i + 1,
      ArrowRight: i + 1,
      ArrowUp: i - 1,
      ArrowLeft: i - 1,
      Home: 0,
      End: items.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    items[(next + items.length) % items.length]?.focus();
  }

  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
      // the browser's own menu doesn't open on top of ours
      onContextMenu={(e) => e.preventDefault()}
      // starts at the point; the layout effect above moves it if needed
      style={{ left: x, top: y }}
      className="menu-in fixed z-50 min-w-56 rounded-xl bg-surface p-1.5 text-fg shadow-2xl ring-1 ring-line"
    >
      <CloseContext.Provider value={onClose}>{children}</CloseContext.Provider>
    </div>,
    document.body,
  );
}

// one row: icon + label. Closes the menu, then runs onSelect. flushSync:
// the menu is really gone (focus back on the message) before onSelect, so
// e.g. Reply moving focus to the message box isn't undone by the menu's
// cleanup a moment later
export function ContextMenuItem({
  icon,
  label,
  onSelect,
  danger = false,
}: ContextMenuItemProps) {
  const close = useContext(CloseContext);
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      onClick={() => {
        flushSync(close);
        onSelect();
      }}
      className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left text-[15px] outline-none hover:bg-fg/10 focus-visible:bg-fg/10 ${
        danger ? 'text-danger' : ''
      }`}
    >
      {/* the icon takes the row's color (red for danger) */}
      <span className="flex size-5 shrink-0 items-center justify-center">
        {icon}
      </span>
      {label}
    </button>
  );
}

export function ContextMenuSeparator() {
  return <div role="separator" className="mx-2 my-1.5 h-px bg-line" />;
}
