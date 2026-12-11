export type MentionQuery = { start: number; query: string };

/** The @word being typed at the caret, or null. The @ must start the text or follow whitespace. */
export function findMentionQuery(text: string, caret: number): MentionQuery | null {
  const before = text.slice(0, caret);
  const match = /(^|\s)@([^\s@]*)$/.exec(before);
  return match ? { start: before.length - match[2].length - 1, query: match[2] } : null;
}

/** Names that start with the query, or have a word that does. Case does not matter. */
export function filterPeople(names: string[], query: string) {
  const q = query.toLowerCase();
  return names.filter((name) => name.toLowerCase().split(/\s+/).some((word) => word.startsWith(q)) || name.toLowerCase().startsWith(q));
}

/** Replaces the @query with the chosen name, keeping exactly one space after it, and says where the caret goes. */
export function insertMention(text: string, { start }: MentionQuery, caret: number, name: string) {
  const spaceFollows = /^\s/.test(text.slice(caret));
  const inserted = spaceFollows ? `@${name}` : `@${name} `;
  return { text: text.slice(0, start) + inserted + text.slice(caret), caret: start + inserted.length + (spaceFollows ? 1 : 0) };
}

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Splits a note into plain and @mention pieces. Only names of real teammates count as mentions. */
export function splitMentions(body: string, names: string[]): { text: string; mention: boolean }[] {
  if (!names.length || !body.includes("@")) return [{ text: body, mention: false }];
  const longestFirst = [...names].sort((a, b) => b.length - a.length).map(escape);
  const pattern = new RegExp(`(?<![\\w@])@(?:${longestFirst.join("|")})(?!\\w)`, "gi");

  const pieces: { text: string; mention: boolean }[] = [];
  let last = 0;
  for (const match of body.matchAll(pattern)) {
    if (match.index > last) pieces.push({ text: body.slice(last, match.index), mention: false });
    pieces.push({ text: match[0], mention: true });
    last = match.index + match[0].length;
  }
  if (last < body.length) pieces.push({ text: body.slice(last), mention: false });
  return pieces;
}
