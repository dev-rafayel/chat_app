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
    replyTo: m.replyTo,
    mentionIds: m.mentionIds,
  };
}

// A group's line about what someone did (see MessageKind): "You added Ann
// and Bob", "Ann removed you", "Bob left", "Ann renamed the group to …".
// nameFor: a person's name. The sentence is written here, not stored, so a
// later rename of a person shows their new name
export function groupLineText(
  line: Pick<UiMessage, 'kind' | 'authorId' | 'userIds' | 'body'>,
  myId: string,
  nameFor: (userId: string) => string,
): string {
  const actor = line.authorId === myId ? 'You' : nameFor(line.authorId);
  const names = (line.userIds ?? []).map((id) =>
    id === myId ? 'you' : nameFor(id),
  );
  const list =
    names.length > 1
      ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
      : (names[0] ?? 'someone');

  switch (line.kind) {
    case 'member_added':
      return `${actor} added ${list}`;
    case 'member_removed':
      return `${actor} removed ${list}`;
    case 'member_left':
      return `${actor} left`;
    case 'title_changed':
      return `${actor} renamed the group to “${line.body}”`;
    case 'admin_changed':
      return `${actor} made ${list} an admin`;
    case 'admin_dismissed':
      return `${actor} dismissed ${list} as admin`;
    case 'group_created':
      return `${actor} created the group “${line.body}”`;
    case 'text':
      return line.body;
  }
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

// Under my newest message: who read it. A direct chat: "Seen". A group:
// "Seen by Ann", "Seen by Ann and Bob", "Seen by Ann, Bob and Cid",
// "Seen by Ann, Bob and 3 others"
export function seenText(names: string[], direct: boolean): string {
  if (direct) return 'Seen';
  if (names.length <= 3) {
    const last = names[names.length - 1];
    const rest = names.slice(0, -1);
    return `Seen by ${rest.length ? `${rest.join(', ')} and ${last}` : last}`;
  }
  return `Seen by ${names.slice(0, 2).join(', ')} and ${names.length - 2} others`;
}
