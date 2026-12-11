import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { AdStatus } from "@/lib/status";

export type LibraryAd = {
  id: string;
  title: string;
  status: AdStatus;
  collectionId: string | null;
  collectionName: string | null;
  createdAt: string;
  latestVersion: number;
  versionCount: number;
  thumbPath: string | null;
};

export type CollectionSummary = { id: string; name: string; count: number };

/** Ads that have at least one finished upload, newest first. One query per request. */
export const getVisibleAds = cache(async (): Promise<LibraryAd[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ads")
    .select(
      "id, title, status, collection_id, created_at, collection:collections(name), versions!inner(number, thumb_path, ready_at)",
    )
    .not("versions.ready_at", "is", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Could not load ads: ${error.message}`);

  return data.map((ad) => {
    const latest = ad.versions.reduce((a, b) => (b.number > a.number ? b : a));
    return {
      id: ad.id,
      title: ad.title,
      status: ad.status,
      collectionId: ad.collection_id,
      collectionName: ad.collection?.name ?? null,
      createdAt: ad.created_at,
      latestVersion: latest.number,
      versionCount: ad.versions.length,
      thumbPath: latest.thumb_path,
    };
  });
});

export const getCollections = cache(async (): Promise<CollectionSummary[]> => {
  const supabase = await createClient();
  const [{ data: collections, error }, ads] = await Promise.all([
    supabase.from("collections").select("id, name").order("name"),
    getVisibleAds(),
  ]);
  if (error) throw new Error(`Could not load collections: ${error.message}`);
  return collections.map((c) => ({
    ...c,
    count: ads.filter((ad) => ad.collectionId === c.id).length,
  }));
});

/** Signs all thumbnails in one request. Returns path -> url. */
export async function signFrames(paths: (string | null)[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => !!p))];
  if (!unique.length) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from("frames").createSignedUrls(unique, 3600);
  const urls: Record<string, string> = {};
  data?.forEach((item) => {
    if (item.path && item.signedUrl) urls[item.path] = item.signedUrl;
  });
  return urls;
}
