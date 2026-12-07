import { useEffect, useRef } from 'react';
import type { ServerEvent } from '@chat/shared';
import { getWsTicket } from '../api';
import { WS_URL } from '../config';
import { FIRST_RETRY_MS, MAX_RETRY_MS } from '@/constants';

export function useChatSocket(
  token: string | null,
  onEvent: (event: ServerEvent) => void,
) {
  // the newest onEvent, read when an event arrives
  const onEventRef = useRef(onEvent);
  useEffect(() => {
    onEventRef.current = onEvent;
  });

  useEffect(() => {
    if (!token) return;
    const accessToken = token;

    let ws: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let retryDelay = FIRST_RETRY_MS;
    let stopped = false; // set by the cleanup: logout, leaving the page, token change

    function scheduleReconnect() {
      if (stopped) return;
      retryTimer = setTimeout(connect, retryDelay);
      retryDelay = Math.min(retryDelay * 2, MAX_RETRY_MS);
    }

    async function connect() {
      // a NEW ticket every time: tickets are single-use and live 30s
      let ticket: string;
      try {
        ({ ticket } = await getWsTicket(accessToken));
      } catch {
        scheduleReconnect(); // gateway/Redis down, or network: try again later
        return;
      }
      if (stopped) return; // unmounted while waiting for the ticket

      ws = new WebSocket(`${WS_URL}?ticket=${encodeURIComponent(ticket)}`);

      ws.onopen = () => {
        retryDelay = FIRST_RETRY_MS;
      };

      ws.onmessage = (e) => {
        try {
          onEventRef.current(JSON.parse(e.data) as ServerEvent);
        } catch {
          // not JSON: ignore it rather than crash the page
        }
      };

      ws.onclose = () => {
        ws = null;
        scheduleReconnect();
      };
    }

    connect();

    return () => {
      stopped = true;
      clearTimeout(retryTimer); // a reconnect may be waiting
      ws?.close();
    };
  }, [token]);
}
