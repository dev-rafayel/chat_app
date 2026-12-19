import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientEvent, ServerEvent } from '@chat/shared';
import { getWsTicket } from '../../api';
import { ApiError } from '../../apiError';
import { WS_URL } from '../../config';
import { logger } from '../../logger';
import {
  FIRST_RETRY_MS,
  MAX_RETRY_MS,
  WS_ACCOUNT_DELETED_CODE,
} from './constants';

// One live WebSocket to ws-gateway while logged in: receives events
// (onEvent) and can send them (the returned `send`).
export function useChatSocket(
  token: string | null,
  onEvent: (event: ServerEvent) => void,
) {
  const [connected, setConnected] = useState(false);
  const [reconnects, setReconnects] = useState(0);
  // the newest onEvent, read when an event arrives
  const onEventRef = useRef(onEvent);
  useEffect(() => {
    onEventRef.current = onEvent;
  });

  // the open socket, or null while (re)connecting. A ref, so `send` below
  // (outside the effect) can reach it; changing it doesn't re-render.
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!token) return;
    const accessToken = token;

    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let retryDelay = FIRST_RETRY_MS;
    let stopped = false; // set by the cleanup: logout, leaving the page, token change
    let everOpened = false;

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
      } catch (err) {
        // 403: the account was deleted, retrying can't help
        if (err instanceof ApiError && err.status === 403) return;
        scheduleReconnect(); // gateway/Redis down, or network: try again later
        return;
      }
      if (stopped) return; // unmounted while waiting for the ticket

      const ws = new WebSocket(
        `${WS_URL}?ticket=${encodeURIComponent(ticket)}`,
      );
      wsRef.current = ws;

      ws.onopen = () => {
        retryDelay = FIRST_RETRY_MS;
        if (everOpened) setReconnects((n) => n + 1);
        everOpened = true;
        setConnected(true);
      };

      ws.onmessage = (e) => {
        try {
          onEventRef.current(JSON.parse(e.data) as ServerEvent);
        } catch {
          // not JSON: ignore it rather than crash the page
        }
      };

      let opened = false;
      ws.addEventListener('open', () => (opened = true));

      ws.onclose = (e) => {
        // a live connection dropped (not our own cleanup, not a failed retry)
        if (opened && !stopped) {
          logger.warn('socket closed', { code: e.code, reason: e.reason });
        }

        // only if it's still this socket: a newer one may have replaced it
        if (wsRef.current === ws) {
          wsRef.current = null;
          setConnected(false);
        }
        // the account was deleted (another tab, another device): stay closed
        if (e.code === WS_ACCOUNT_DELETED_CODE) return;
        scheduleReconnect();
      };
    }

    connect();

    return () => {
      stopped = true;
      clearTimeout(retryTimer); // a reconnect may be waiting
      wsRef.current?.close();
      wsRef.current = null;
      setConnected(false);
    };
  }, [token]);

  // Sends an event if the socket is open. While connecting or reconnecting
  // it's skipped: fine for "typing", the next one comes a few seconds later.
  // useCallback: the same function every render, safe in effect dependencies.
  const sendEvent = useCallback((event: ClientEvent) => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
    }
  }, []);

  return { sendEvent, connected, reconnects };
}
