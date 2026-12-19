// Constants used only by lib/messages

// "Ann pinned “…”": how much of the pinned message the line quotes
export const PINNED_LINE_QUOTE_MAX = 40;

// @username, not inside a longer name ("@ann" in "@anna" is not Ann) and
// not after a letter ("ann@ann.com" is an email, not a mention)
export const MENTION_PATTERN =
  /(?<![A-Za-z0-9_])@([A-Za-z0-9_]{3,32})(?![A-Za-z0-9_])/g;
