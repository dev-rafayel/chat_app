// Constants used only by the activity components

// widths of the fake rows' lines: "Name reacted to …" and the preview under
// it. Fixed, so they don't change on every render
export const ACTIVITY_SKELETON_ROWS = [
  ['w-40', 'w-48'],
  ['w-32', 'w-36'],
  ['w-44', 'w-52'],
  ['w-36', 'w-28'],
  ['w-28', 'w-44'],
  ['w-40', 'w-32'],
  ['w-32', 'w-48'],
  ['w-44', 'w-36'],
] as const;

// Activity's first page couldn't be loaded (LoadError, with Try again)
export const ACTIVITY_LOAD_ERROR_TITLE = "Couldn't load activity";
