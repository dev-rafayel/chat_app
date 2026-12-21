'use client';

import { useState, type CSSProperties } from 'react';
import { useAuth } from '@/context/AuthProvider';
import { getErrorMessage, toFieldErrors } from '@/lib/formErrors';
import type { WelcomeNameProps } from './types';

// position in the rise-in sequence (see .welcome-step in globals.css)
const step = (i: number) => ({ '--i': i }) as CSSProperties;

// Shown over the chat after the first sign-in, until the user picks a display
// name. Saving updates the user right away (the sidebar shows the new name
// behind the card), then the card animates out and onClosed() removes it.
export function WelcomeName({ username, onClosed }: WelcomeNameProps) {
  const { setDisplayName } = useAuth();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  const shown = name.trim() || username; // what the avatar letter follows

  async function save(displayName: string) {
    setSaving(true);
    setError(null);
    try {
      await setDisplayName(displayName);
      setLeaving(true); // onAnimationEnd below closes it once the card is gone
    } catch (err) {
      setError(
        toFieldErrors<'displayName'>(err).displayName ?? getErrorMessage(err),
      );
      setSaving(false);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (name.trim()) void save(name.trim());
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      className="welcome-backdrop fixed inset-0 z-50 flex items-center justify-center bg-surface/70 px-4 backdrop-blur-md"
    >
      <form
        onSubmit={handleSubmit}
        // only the card's own leave animation, not its children's
        onAnimationEnd={(e) => {
          if (leaving && e.target === e.currentTarget) onClosed();
        }}
        className={`flex w-full max-w-sm flex-col items-center gap-6 rounded-2xl border border-line bg-surface p-8 text-center shadow-xl ${leaving ? 'welcome-leaving' : ''}`}
      >
        <div
          style={step(0)}
          className="welcome-step flex h-20 w-20 items-center justify-center rounded-full bg-accent text-3xl font-semibold text-white"
        >
          {/* key: a new letter remounts only the letter, replaying its pop */}
          <span
            key={shown[0]?.toUpperCase()}
            className="welcome-pop inline-block"
          >
            {shown[0]?.toUpperCase()}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <p style={step(1)} className="welcome-step text-sm text-muted">
            Welcome, @{username}
          </p>
          <h2
            id="welcome-title"
            style={step(2)}
            className="welcome-step text-2xl font-semibold tracking-tight text-fg"
          >
            What should we call you?
          </h2>
          <p style={step(3)} className="welcome-step text-sm text-secondary">
            This is the name people see in their chats.
          </p>
        </div>

        <div
          style={step(4)}
          className="welcome-step flex w-full flex-col gap-1.5"
        >
          <input
            autoFocus
            aria-label="Your name"
            placeholder="Your name"
            maxLength={32}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={saving}
            className="h-12 rounded-xl bg-subtle px-4 text-center text-base ring-1 ring-line-strong outline-none focus:ring-faint"
          />
          {error && <p className="text-xs font-medium text-danger">{error}</p>}
        </div>

        <div
          style={step(5)}
          className="welcome-step flex w-full flex-col gap-2"
        >
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="h-11 cursor-pointer rounded-xl bg-accent text-[15px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Continue'}
          </button>
          <button
            type="button"
            onClick={() => void save(username)}
            disabled={saving}
            className="text-sm font-medium text-muted hover:text-fg disabled:opacity-50"
          >
            Just use @{username}
          </button>
        </div>
      </form>
    </div>
  );
}
