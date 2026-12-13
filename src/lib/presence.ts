/** What each open tab tells the others: who it is and whether they are typing a note. */
export type PresenceMeta = { userId: string; name: string; typing: boolean };

export type Peer = { userId: string; name: string; typing: boolean };

/**
 * Supabase presence state is one entry per open tab, keyed by tab. This folds it into one entry per person,
 * leaving out the viewer's own tabs. Someone counts as typing if any of their tabs is.
 */
export function peersFrom(state: Record<string, PresenceMeta[]>, meId: string): Peer[] {
  const people = new Map<string, Peer>();
  for (const metas of Object.values(state)) {
    for (const meta of metas) {
      if (!meta.userId || meta.userId === meId) continue;
      const known = people.get(meta.userId);
      people.set(meta.userId, { userId: meta.userId, name: meta.name, typing: !!known?.typing || meta.typing });
    }
  }
  return [...people.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** "Ana is typing", "Ana and Ben are typing", "Ana, Ben and 2 others are typing". Empty when nobody is. */
export function typingLabel(peers: Peer[]) {
  const names = peers.filter((p) => p.typing).map((p) => p.name.split(/\s+/)[0]);
  if (names.length === 0) return "";
  if (names.length === 1) return `${names[0]} is typing`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} ${names.length === 3 ? "other" : "others"} are typing`;
}
