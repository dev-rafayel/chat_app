// A gray placeholder in the shape of content that hasn't loaded yet. Size
// and shape come from className (e.g. "h-3 w-24", "rounded-2xl").
// motion-safe: no pulsing for people who turned animations off.
export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`block rounded bg-fill-strong motion-safe:animate-pulse ${className}`}
    />
  );
}
