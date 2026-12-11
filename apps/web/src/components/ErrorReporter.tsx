'use client';

import { useEffect } from 'react';
import { logger } from '@/lib/logger';

// Sends browser crashes to Better Stack: errors nobody caught, and promises
// that failed without a .catch. Renders nothing; mounted once in the layout.
export function ErrorReporter() {
  useEffect(() => {
    function onError(e: ErrorEvent) {
      logger.error('uncaught error', {
        message: e.message,
        file: e.filename,
        line: e.lineno,
        stack: e.error instanceof Error ? e.error.stack : undefined,
      });
    }

    function onRejection(e: PromiseRejectionEvent) {
      const reason = e.reason;
      logger.error('unhandled rejection', {
        message: reason instanceof Error ? reason.message : String(reason),
        stack: reason instanceof Error ? reason.stack : undefined,
      });
    }

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  return null;
}
