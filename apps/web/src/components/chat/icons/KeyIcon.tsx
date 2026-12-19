// A key (Settings → Account). Takes the text color (currentColor).
export function KeyIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="8" cy="15" r="4" />
      <path d="M10.8 12.2 20 3" />
      <path d="m17 6 3 3" />
      <path d="m14.5 8.5 2 2" />
    </svg>
  );
}
