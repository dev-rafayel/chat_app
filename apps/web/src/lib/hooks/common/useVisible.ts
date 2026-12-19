import { useSyncExternalStore } from 'react';

// useSyncExternalStore: the way React reads a value that lives outside React
// (here: the document) and re-renders when it changes.
function subscribe(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

export function useVisible() {
  return useSyncExternalStore(
    subscribe,
    () => document.visibilityState === 'visible', // in the browser
    () => true, // on the server (no document): assume visible
  );
}
