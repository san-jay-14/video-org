const VIDEO_EXTENSION = /\.(mp4|webm|mov|m4v)$/i;

/**
 * A comparable form of a file name or an ad title: no extension, no case, no punctuation,
 * and no trailing version or copy marker, so "Hook_test-v2.mp4" and "Hook test" compare equal.
 */
export function normalizeName(name: string) {
  let value = name.replace(VIDEO_EXTENSION, "").toLowerCase().replace(/[\s_.\-]+/g, " ").trim();
  const trailing = /\s*(?:\(\d+\)|\(?v(?:ersion)?\s*\d+\)?|copy(?:\s*\d+)?)$/;
  // Never strip a name down to nothing: "v2.mp4" stays "v2".
  for (let next = value.replace(trailing, "").trim(); next && next !== value; next = value.replace(trailing, "").trim()) value = next;
  return value;
}

export type NameMatch = { adId: string; title: string; latestVersion: number; sameFile: boolean };

type AdRow = { id: string; title: string; versions: { number: number; file_name: string | null; ready_at: string | null }[] };

/** Ads whose title, or whose uploaded file names, match the file being uploaded. Exact file name matches come first. */
export function findNameMatches(fileName: string, ads: AdRow[]): NameMatch[] {
  const wanted = normalizeName(fileName);
  if (!wanted) return [];

  return ads
    .flatMap((ad): NameMatch[] => {
      const ready = ad.versions.filter((v) => v.ready_at);
      if (!ready.length) return [];
      const sameFile = ready.some((v) => v.file_name?.toLowerCase() === fileName.toLowerCase());
      const similar = normalizeName(ad.title) === wanted || ready.some((v) => v.file_name && normalizeName(v.file_name) === wanted);
      if (!sameFile && !similar) return [];
      return [{ adId: ad.id, title: ad.title, latestVersion: Math.max(...ready.map((v) => v.number)), sameFile }];
    })
    .sort((a, b) => Number(b.sameFile) - Number(a.sameFile))
    .slice(0, 3);
}
