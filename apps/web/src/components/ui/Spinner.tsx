export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-screen items-center justify-center">
      <span className="size-8 animate-spin rounded-full border-4 border-zinc-200 border-t-zinc-900" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
