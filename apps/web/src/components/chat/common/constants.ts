// Constants used only by the common components

// contact info: how long a copy button shows ✓ after a click
export const COPIED_MS = 1500;

// the green online dot on the avatar's bottom-right edge; the white ring
// cuts it out of the photo
export const AVATAR_DOT_CLASSES = {
  sm: 'size-2.5 ring-2',
  md: 'size-3 ring-2',
  lg: 'size-5 ring-4',
} as const;

// Background of a letter / group-icon avatar without a photo. Each person or
// group always gets the same one (picked from its id: see avatarColor), so
// people are easy to tell apart in the list. Mid tones: the white letter is
// readable on all of them, in light and dark mode.
export const AVATAR_COLORS = [
  '#e5484d', // red
  '#e2671f', // orange
  '#2f9e5c', // green
  '#12a594', // teal
  '#0d8fe8', // blue
  '#5b5bd6', // indigo
  '#8e4ec6', // purple
  '#d6409f', // pink
] as const;
