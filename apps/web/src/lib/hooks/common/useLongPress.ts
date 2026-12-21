'use client';

import { useEffect, useRef } from 'react';

// how long a finger rests before it counts as a long-press (ms), and how far
// it may move meanwhile (px: more is a scroll, not a press)
const LONG_PRESS_MS = 500;
const LONG_PRESS_SLOP = 10;
// after a long-press, the browser's own "context menu" (Android sends one
// for the same press) is ignored this long (ms)
const OWN_MENU_IGNORE_MS = 1000;

// Long-press on touch screens, for the menus that right-click opens with a
// mouse: iPhones never send a right-click (contextmenu), Android does but
// late and not everywhere. One finger at a time, so one hook serves a whole
// list: spread bind(open) on each row.
//   const longPress = useLongPress();
//   <div {...longPress.bind((x, y) => openMenu(x, y))}
//        onContextMenu={(e) => { if (longPress.handled(e)) return; … }}>
export function useLongPress() {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const firedAt = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  function cancel() {
    clearTimeout(timer.current);
    start.current = null;
  }

  const recently = () => Date.now() - firedAt.current < OWN_MENU_IGNORE_MS;

  function bind(onLongPress: (x: number, y: number) => void) {
    return {
      onTouchStart(e: React.TouchEvent) {
        cancel();
        if (e.touches.length !== 1) return; // two fingers: a pinch
        const t = e.touches[0];
        start.current = { x: t.clientX, y: t.clientY };
        timer.current = setTimeout(() => {
          const at = start.current;
          if (!at) return;
          firedAt.current = Date.now();
          navigator.vibrate?.(10); // a small tick where phones support it
          onLongPress(at.x, at.y);
        }, LONG_PRESS_MS);
      },
      onTouchMove(e: React.TouchEvent) {
        const at = start.current;
        const t = e.touches[0];
        if (
          at &&
          t &&
          Math.hypot(t.clientX - at.x, t.clientY - at.y) > LONG_PRESS_SLOP
        )
          cancel(); // scrolling
      },
      onTouchEnd(e: React.TouchEvent) {
        // the finger lifting after a long-press must not also "click" (open
        // the chat, select the row)
        if (recently()) e.preventDefault();
        cancel();
      },
      onTouchCancel: cancel,
    };
  }

  // in onContextMenu: true = the long-press already opened the menu (an
  // Android duplicate, swallowed); otherwise a waiting long-press is dropped,
  // as this menu opens instead
  function handled(e: React.MouseEvent) {
    if (recently()) {
      e.preventDefault();
      return true;
    }
    cancel();
    return false;
  }

  return { bind, handled };
}
