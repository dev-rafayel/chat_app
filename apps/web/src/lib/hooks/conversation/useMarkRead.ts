import { useEffect, useRef } from 'react';
import { markRead } from '../../api';
import { errorContext, logger } from '../../logger';

export function useMarkRead(
  token: string | null,
  conversationId: string | undefined,
  newestId: string | undefined, // newest message on screen with a server id
  visible: boolean,
  onRead: (conversationId: string) => void,
) {
  // the newest onRead, like onEventRef in useChatSocket
  const onReadRef = useRef(onRead);
  useEffect(() => {
    onReadRef.current = onRead;
  });

  // what was last reported, per chat. A ref: no re-render needed.
  const reported = useRef(new Map<string, string>());

  useEffect(() => {
    if (!token || !conversationId || !newestId || !visible) return;

    // ULIDs sort by time as strings: only report something newer
    const last = reported.current.get(conversationId);
    if (last && newestId <= last) return;

    markRead(token, conversationId, newestId)
      .then(() => {
        // remember only on success: a failure is retried by the next
        // trigger (next message, or the tab becoming visible again)
        const prev = reported.current.get(conversationId);
        if (!prev || newestId > prev) {
          reported.current.set(conversationId, newestId);
        }
        onReadRef.current(conversationId);
      })
      .catch((err) => {
        logger.warn('mark read failed', { conversationId, ...errorContext(err) });
        // otherwise ignored: the badge just stays until the next successful report
      });
  }, [token, conversationId, newestId, visible]);
}
