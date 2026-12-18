// The bell, drawn with lines. No color of its own: stroke="currentColor"
// takes the text color of whatever it's in (or of the className given).
// off: crossed out (a muted chat)
export function BellIcon({
  className = 'h-5 w-5',
  off = false,
}: {
  className?: string;
  off?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      {off && <path d="M3 3l18 18" />}
    </svg>
  );
}
