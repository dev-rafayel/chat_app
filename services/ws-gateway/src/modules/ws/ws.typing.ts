import type { WebSocket } from 'ws';
import {
  conversationMembersKey,
  type TypingClientEvent,
  type TypingEvent,
} from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { redis } from '../../utils/redis.js';
import { TYPING_MIN_INTERVAL_MS } from './constants.js';
import { publishToUser } from './ws.pubsub.js';

// when each socket last sent "typing" on (WeakMap: forgotten with the socket)
const lastTypingAt = new WeakMap<WebSocket, number>();

// "userId is typing in event.conversationId": tell the chat's other members.
// Not saved anywhere. Members come from the Redis set chat keeps
// (conversationMembersKey): the gateway has no database.
export async function handleTyping(
  ws: WebSocket,
  userId: string,
  event: TypingClientEvent,
): Promise<void> {
  const now = Date.now();
  if (now - (lastTypingAt.get(ws) ?? 0) < TYPING_MIN_INTERVAL_MS) {
    return; // too soon after the last one: drop it (anti-spam)
  }
  lastTypingAt.set(ws, now);

  const { conversationId } = event;
  try {
    const members = await redis.smembers(
      conversationMembersKey(conversationId),
    );
    // not a member (or an unknown chat): ignore it. Without this check
    // anyone could send "typing" into any chat whose id they know
    if (!members.includes(userId)) {
      logger.debug({ userId, conversationId }, 'typing from a non-member');
      return;
    }

    const typing: TypingEvent = {
      type: 'typing',
      conversationId,
      fromUserId: userId,
    };
    await Promise.all(
      members
        .filter((memberId) => memberId !== userId)
        .map((memberId) => publishToUser(memberId, typing)),
    );
  } catch (err) {
    logger.error({ err, userId, conversationId }, 'typing publish failed');
  }
}
