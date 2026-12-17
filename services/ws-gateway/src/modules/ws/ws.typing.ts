import type { WebSocket } from 'ws';
import type { TypingClientEvent, TypingEvent } from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { TYPING_MIN_INTERVAL_MS } from './constants.js';
import { blockedPairs } from './ws.blocks.js';
import { publishToUser } from './ws.pubsub.js';

// when each socket last sent "typing" on (WeakMap: forgotten with the socket)
const lastTypingAt = new WeakMap<WebSocket, number>();

// "userId is typing to event.toUserId": tell that user. Not saved anywhere.
export async function handleTyping(
  ws: WebSocket,
  userId: string,
  event: TypingClientEvent,
): Promise<void> {
  if (event.toUserId === userId) {
    return; // typing to yourself: nobody to tell
  }

  const now = Date.now();
  if (now - (lastTypingAt.get(ws) ?? 0) < TYPING_MIN_INTERVAL_MS) {
    return; // too soon after the last one: drop it (anti-spam)
  }
  lastTypingAt.set(ws, now);

  try {
    // blocked either way: "typing…" isn't shown
    const [blocked] = await blockedPairs([[userId, event.toUserId]]);
    if (blocked) return;

    const typing: TypingEvent = { type: 'typing', fromUserId: userId };
    await publishToUser(event.toUserId, typing);
  } catch (err) {
    logger.error({ err, userId }, 'typing publish failed');
  }
}
