import type { ChatMessage, MessageReaction } from '@chat/shared';
import type { UiMessage } from '../types';
import { PINNED_LINE_QUOTE_MAX } from './constants';
import type { ReactionChip } from './types';
import { MESSAGE_UNAVAILABLE_TEXT } from '@/constants';

// A message the server has saved (from POST /messages, the socket, or history)
// becomes a 'sent' bubble.
// A deleted account's text comes with body '' + unavailable: it's shown as
// "Message unavailable" (in the bubble and in a quote of it).
export function toUiMessage(m: ChatMessage): UiMessage {
  const replyTo =
    m.replyTo && !m.replyTo.deleted && m.replyTo.unavailable
      ? { ...m.replyTo, body: MESSAGE_UNAVAILABLE_TEXT }
      : m.replyTo;
  return {
    id: m.id,
    clientMsgId: m.clientMsgId,
    kind: m.kind,
    userIds: m.userIds,
    body: m.unavailable ? MESSAGE_UNAVAILABLE_TEXT : m.body,
    unavailable: m.unavailable,
    authorId: m.authorId,
    createdAt: m.createdAt,
    editedAt: m.editedAt,
    status: 'sent',
    reactions: m.reactions ?? [],
    replyTo,
    mentionIds: m.mentionIds,
  };
}

// A group's line about what someone did (see MessageKind): "You added Ann
// and Bob", "Ann removed you", "Bob left", "Ann renamed the group to …".
// nameFor: a person's name. The sentence is written here, not stored, so a
// later rename of a person shows their new name
export function groupLineText(
  line: Pick<UiMessage, 'kind' | 'authorId' | 'userIds' | 'body' | 'replyTo'>,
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
    case 'photo_changed':
      // body 'removed': the photo was taken away; '' = a new one
      return line.body === 'removed'
        ? `${actor} removed the group photo`
        : `${actor} changed the group photo`;
    case 'admin_changed':
      return `${actor} made ${list} an admin`;
    case 'admin_dismissed':
      return `${actor} dismissed ${list} as admin`;
    case 'group_created':
      return `${actor} created the group “${line.body}”`;
    case 'message_pinned':
      // the chat list's last message has no quote: just "pinned a message"
      return line.replyTo && !line.replyTo.deleted
        ? `${actor} pinned “${shorten(line.replyTo.body, PINNED_LINE_QUOTE_MAX)}”`
        : `${actor} pinned a message`;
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

// at most max characters: longer text is cut with "…"
function shorten(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
