import type { WebSocket } from 'ws';
import {
  conversationMembersKey,
  type TypingClientEvent,
  type TypingEvent,
} from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { redis } from '../../utils/redis.js';
import { TYPING_MIN_INTERVAL_MS } from './typing.constants.js';
import { blockedPairs } from '../../utils/blocks.js';
import { publishToUser } from '../delivery/delivery.service.js';

// when each socket last sent "typing" on (WeakMap: forgotten with the socket)
const lastTypingAt = new WeakMap<WebSocket, number>();

// "userId is typing in event.conversationId": tell the chat's other members,
// except anyone they blocked or who blocked them. Not saved anywhere.
// Members come from the Redis set chat keeps (conversationMembersKey): the
// gateway has no database.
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

    // blocked either way: "typing…" isn't shown to that person
    const others = members.filter((memberId) => memberId !== userId);
    const blocked = await blockedPairs(
      others.map((memberId): [string, string] => [userId, memberId]),
    );
    const to = others.filter((_, i) => !blocked[i]);

    const typing: TypingEvent = {
      type: 'typing',
      conversationId,
      fromUserId: userId,
    };
    await Promise.all(to.map((memberId) => publishToUser(memberId, typing)));
  } catch (err) {
    logger.error({ err, userId, conversationId }, 'typing publish failed');
  }
}
