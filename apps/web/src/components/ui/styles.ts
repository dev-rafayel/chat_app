// The app's form look, in one place: rounded, gray-filled fields with a thin
// line (no colored focus border, like the search fields: a neutral ring),
// and rounded buttons. Add sizes / widths where used.
export const fieldClass =
  'rounded-xl bg-subtle px-3 py-2.5 text-[15px] text-fg ring-1 ring-line-strong outline-none placeholder:text-muted focus:ring-faint';

export const primaryButtonClass =
  'cursor-pointer rounded-xl bg-accent text-[15px] font-medium text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40';

export const secondaryButtonClass =
  'cursor-pointer rounded-xl bg-fill text-[15px] font-medium text-fg hover:bg-fill-strong disabled:cursor-not-allowed disabled:opacity-40';
