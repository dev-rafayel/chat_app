import type { ChatMessage, MessageReaction } from '@chat/shared';
import type { ReactionChip, UiMessage } from './types';

// A message the server has saved (from POST /messages, the socket, or history)
// becomes a 'sent' bubble.
export function toUiMessage(m: ChatMessage): UiMessage {
  return {
    id: m.id,
    clientMsgId: m.clientMsgId,
    kind: m.kind,
    userIds: m.userIds,
    body: m.body,
    authorId: m.authorId,
    createdAt: m.createdAt,
    editedAt: m.editedAt,
    status: 'sent',
    reactions: m.reactions ?? [],
  };
}

// A group's "X added Y" line: "You added Ann and Bob", "Ann added you".
// nameFor: a member's name (the line is written on the client, so a later
// rename shows the new name)
export function memberAddedText(
  authorId: string,
  userIds: string[],
  myId: string,
  nameFor: (userId: string) => string,
): string {
  const actor = authorId === myId ? 'You' : nameFor(authorId);
  const names = userIds.map((id) => (id === myId ? 'you' : nameFor(id)));
  const list =
    names.length > 1
      ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
      : names[0];
  return `${actor} added ${list}`;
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
