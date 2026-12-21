// A read (GET) that hasn't answered after this long is given up: the page
// shows "Couldn't load … Check your connection" with Try again instead of
// loading forever. Writes (send, save, upload) aren't cut off: the server
// may still be doing them
export const LOAD_TIMEOUT_MS = 15_000;
