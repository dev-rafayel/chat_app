'use client';

import { useState } from 'react';
import { getErrorMessage, toFieldErrors } from '../../formErrors';

// The error/loading boilerplate every form repeats, in one place:
//   const { error, loading, run } = useSubmit();
//   run(async () => { await someApiCall(); ... });
export function useSubmit() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function run(action: () => Promise<void>) {
    setError(null);
    setLoading(true);
    try {
      await action();
    } catch (err) {
      // a 400 "Validation failed" is vague: show the first field's message instead
      const firstFieldError = Object.values(toFieldErrors<string>(err))[0];
      setError(firstFieldError ?? getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return { error, setError, loading, run };
}
