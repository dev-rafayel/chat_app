'use client';

import { useEffect, useRef } from 'react';

// After a reconnect, live events from while the socket was down are lost:
// catchUp fetches again what they would have changed. Through a ref: it
// runs once per reconnect, not whenever catchUp changes (it's new on every
// render). reconnects 0 = the first connect, nothing was missed
export function useReconnectCatchUp(reconnects: number, catchUp: () => void) {
  const catchUpRef = useRef(catchUp);
  useEffect(() => {
    catchUpRef.current = catchUp;
  });
  useEffect(() => {
    if (reconnects > 0) catchUpRef.current();
  }, [reconnects]);
}
