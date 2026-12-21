// Small line icons (the message menu, the message box). They take the text
// color. One file: each is a few lines and they share the same frame.

function Stroke({
  children,
  className = 'size-5',
}: {
  children: React.ReactNode;
  className?: string;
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
      {children}
    </svg>
  );
}

// an arrow curving back to the left
export function ReplyIcon() {
  return (
    <Stroke>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </Stroke>
  );
}

// two overlapping sheets
export function CopyIcon() {
  return (
    <Stroke>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h8" />
    </Stroke>
  );
}

// a push pin; `off`: crossed out (Unpin)
export function PinIcon({
  off = false,
  className,
}: {
  off?: boolean;
  className?: string;
}) {
  return (
    <Stroke className={className}>
      <path d="M9 4h6l-1 6 3 3H7l3-3-1-6z" />
      <path d="M12 13v7" />
      {off && <path d="M4 4l16 16" />}
    </Stroke>
  );
}

// a pencil (Edit)
export function PencilIcon() {
  return (
    <Stroke>
      <path d="M4 20h4L19 9l-4-4L4 16v4z" />
      <path d="M13.5 6.5l4 4" />
    </Stroke>
  );
}

// a plus (more emoji)
export function PlusIcon() {
  return (
    <Stroke>
      <path d="M12 5v14M5 12h14" />
    </Stroke>
  );
}

// ✕ (cancel / close)
export function CloseIcon({ className }: { className?: string }) {
  return (
    <Stroke className={className}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Stroke>
  );
}

// ✓ (save an edit)
export function CheckIcon({ className }: { className?: string }) {
  return (
    <Stroke className={className}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Stroke>
  );
}

// a paper plane (send)
export function ClockIcon({ className }: { className?: string }) {
  return (
    <Stroke className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Stroke>
  );
}

export function SendIcon() {
  return (
    <Stroke>
      <path d="M4 12 20 4l-4 16-4-7-8-1z" />
      <path d="M12 13l8-9" />
    </Stroke>
  );
}

// an arrow out of a door (Leave group)
export function LeaveIcon() {
  return (
    <Stroke>
      <path d="M14 4H6v16h8" />
      <path d="M10 12h10M17 9l3 3-3 3" />
    </Stroke>
  );
}

// a check in a circle (Select messages)
export function CheckCircleIcon() {
  return (
    <Stroke>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 12.5l2.5 2.5 4.5-5" />
    </Stroke>
  );
}

// a magnifier (the search fields)
export function SearchIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <Stroke className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </Stroke>
  );
}

// "!" in a circle: something went wrong
export function AlertIcon({ className }: { className?: string }) {
  return (
    <Stroke className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5" />
      <path d="M12 16.2v.3" />
    </Stroke>
  );
}

// a circular arrow: try again
export function RetryIcon({ className }: { className?: string }) {
  return (
    <Stroke className={className}>
      <path d="M20 11a8 8 0 1 0-2.3 6.3" />
      <path d="M20 4v7h-7" />
    </Stroke>
  );
}
