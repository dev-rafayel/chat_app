import type { GroupConversation, Mentionable } from '@/lib/types';
import { mentionedIds } from '@/lib/messages/mentions';
import { presenceText } from '@/lib/realtime/presence';
import { nameOf, nameOrSomeone } from '@/lib/users';
import type { ChatPeopleInput } from './types';

// "Who is this?" for the open chat: names, usernames, who can be
// @mentioned, and the online / last seen line. Everything comes from the
// chat list's people (the conversations store), plus you and the open direct
// chat's person. Plain functions of this render's data: no state
export function useChatPeople({
  me,
  people,
  active,
  openGroup,
  isOnline,
  lastSeen,
}: ChatPeopleInput) {
  const myId = me?.id;

  // someone the list knows (a direct chat with them, or a group they're in)
  function actorOf(userId: string) {
    return people.get(userId) ?? null;
  }
  // their name, or "Someone"
  function nameById(userId: string) {
    return nameOrSomeone(actorOf(userId));
  }
  // anyone's name in the open chat, for quotes: "You", the other person of
  // a direct chat, or a group member
  function personName(userId: string) {
    if (userId === myId) return 'You';
    return nameOrSomeone(
      active?.type === 'direct' && active.user.id === userId
        ? active.user
        : actorOf(userId),
    );
  }
  // anyone's username, for @mentions: yours, or someone the list knows
  function usernameOf(userId: string) {
    if (userId === myId) return me?.username ?? null;
    return actorOf(userId)?.username ?? null;
  }
  // who you can @mention in the open group: the members but you (ones whose
  // names are loaded). None if you were removed (you can't write)
  const mentionable = mentionableIn(openGroup, myId, actorOf);
  // who a text you wrote @mentions (groups only)
  function mentionsIn(body: string) {
    return mentionable ? mentionedIds(body, mentionable) : undefined;
  }
  // online / last seen … / @username
  function statusOf(person: { id: string; username: string }) {
    return presenceText(person, isOnline, lastSeen);
  }

  return {
    actorOf,
    nameById,
    personName,
    usernameOf,
    mentionable,
    mentionsIn,
    statusOf,
  };
}

function mentionableIn(
  group: GroupConversation | null,
  myId: string | undefined,
  actorOf: (
    userId: string,
  ) => { username: string; displayName: string | null } | null,
): Mentionable[] | undefined {
  if (!group || group.removed) return undefined;
  return group.memberIds.flatMap((id) => {
    const person = id === myId ? null : actorOf(id);
    return person
      ? [{ id, username: person.username, name: nameOf(person) }]
      : [];
  });
}
