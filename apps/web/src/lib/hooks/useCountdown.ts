'use client';

import { useEffect, useState } from 'react';

// Counts down once per second until 0.
//   const { secondsLeft, start } = useCountdown(60);
//   start(60) restarts it.
export function useCountdown(initialSeconds = 0) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    // every time secondsLeft changes, schedule the next tick in 1s
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    // cleanup: if the component disappears (or restarts), cancel the pending tick
    return () => clearTimeout(id);
  }, [secondsLeft]);

  return { secondsLeft, start: setSecondsLeft };
}
