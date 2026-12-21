// Constants used only by lib/hooks/conversation

// wait this long after the last key before asking the server
export const MESSAGE_SEARCH_DEBOUNCE_MS = 300;

// how close to the top (px) counts as "scrolled up far enough to load more"
export const LOAD_OLDER_AT = 120;

// how close to the bottom (px) still counts as "reading the latest": a new
// message then scrolls into view; farther up, it doesn't (the ↓ button counts it)
export const NEAR_BOTTOM_AT = 150;

// how far from the bottom (px) the "jump to latest" ↓ button appears
export const JUMP_BUTTON_AT = 400;
