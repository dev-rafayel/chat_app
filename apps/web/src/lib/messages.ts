import type { ChatMessage, MessageReaction } from '@chat/shared';
import type { ReactionChip, UiMessage } from './types';

// A message the server has saved (from POST /messages, the socket, or history)
// becomes a 'sent' bubble.
export function toUiMessage(m: ChatMessage): UiMessage {
  return {
    id: m.id,
    clientMsgId: m.clientMsgId,
    body: m.body,
    authorId: m.authorId,
    createdAt: m.createdAt,
    editedAt: m.editedAt,
    status: 'sent',
    reactions: m.reactions ?? [],
  };
}

export function groupReactions(
  reactions: MessageReaction[],
  myId: string,
): ReactionChip[] {
  const reactionChips = new Map<string, ReactionChip>();
  for (const r of reactions) {
    let chip = reactionChips.get(r.emoji);
    if (!chip) {
      chip = { emoji: r.emoji, count: 0, mine: false };
      reactionChips.set(r.emoji, chip);
    }
    chip.count += 1;
    if (r.userId === myId) chip.mine = true;
  }
  return [...reactionChips.values()];
}
