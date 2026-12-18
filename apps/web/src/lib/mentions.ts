// @mentions are written as @username: usernames are unique and have no
// spaces (letters, digits, _; 3-32), so "@ann" can only mean one person

// someone a message can mention (a group member, not you)
export type Mentionable = { id: string; username: string; name: string };

// @username, not inside a longer name ("@ann" in "@anna" is not Ann) and
// not after a letter ("ann@ann.com" is an email, not a mention)
const MENTION = /(?<![A-Za-z0-9_])@([A-Za-z0-9_]{3,32})(?![A-Za-z0-9_])/g;

// the people the text @mentions, by id (no repeats). Usernames match
// without case, like login
export function mentionedIds(body: string, people: Mentionable[]): string[] {
  const byName = new Map(people.map((p) => [p.username.toLowerCase(), p.id]));
  const ids = new Set<string>();
  for (const [, username] of body.matchAll(MENTION)) {
    const id = byName.get(username!.toLowerCase());
    if (id) ids.add(id);
  }
  return [...ids];
}

// The text in pieces, for drawing: a piece with `username` is an @mention
// of one of `usernames` (the people the server says it mentions); the rest
// is plain text. "@someone" that isn't one of them stays plain
export function splitMentions(
  body: string,
  usernames: Set<string>, // lowercase
): { text: string; username?: string }[] {
  const pieces: { text: string; username?: string }[] = [];
  let last = 0;
  for (const match of body.matchAll(MENTION)) {
    const username = match[1]!.toLowerCase();
    if (!usernames.has(username)) continue;
    if (match.index > last)
      pieces.push({ text: body.slice(last, match.index) });
    pieces.push({ text: match[0], username });
    last = match.index + match[0].length;
  }
  if (last < body.length) pieces.push({ text: body.slice(last) });
  return pieces;
}

// Typing a mention: the "@ann" just before the cursor (at the start or
// after a space). Returns where the @ is and what follows it, or null
export function mentionAtCursor(
  text: string,
  cursor: number,
): { start: number; query: string } | null {
  const match = /(?:^|\s)@([A-Za-z0-9_]{0,32})$/.exec(text.slice(0, cursor));
  if (!match) return null;
  const query = match[1]!;
  return { start: cursor - query.length - 1, query };
}

// the people to suggest for what's typed after @: username or name starts
// with it first, then ones that only contain it
export function suggestMentions(
  people: Mentionable[],
  query: string,
  max: number,
): Mentionable[] {
  const q = query.toLowerCase();
  const starts: Mentionable[] = [];
  const contains: Mentionable[] = [];
  for (const p of people) {
    const u = p.username.toLowerCase();
    const n = p.name.toLowerCase();
    if (u.startsWith(q) || n.startsWith(q)) starts.push(p);
    else if (u.includes(q) || n.includes(q)) contains.push(p);
  }
  return [...starts, ...contains].slice(0, max);
}
