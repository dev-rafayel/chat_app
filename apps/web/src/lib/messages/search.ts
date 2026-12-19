// "Hello hello" searched for "hello" -> [{Hello, match}, {" "}, {hello, match}].
// Any case, like the server's ILIKE. The query is escaped, so "a.b" or
// "(" are plain text, not regex
export function splitMatches(
  text: string,
  query: string,
): { text: string; match: boolean }[] {
  if (!query) return [{ text, match: false }];
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // the capture group keeps the matches in split()'s output: odd = a match
  return text
    .split(new RegExp(`(${escaped})`, 'giu'))
    .map((piece, i) => ({ text: piece, match: i % 2 === 1 }))
    .filter((piece) => piece.text !== '');
}
