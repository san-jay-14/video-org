import { cookies } from "next/headers";
import { LibraryView } from "@/components/library/library-view";
import { DEFAULT_RATIO, RATIO_COOKIE, isRatio } from "@/lib/frame-ratio";
import { getCollections, getVisibleAds, signFrames } from "@/lib/library";

type Props = {
  collection?: { id: string; name: string };
  searchParams: { [key: string]: string | string[] | undefined };
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * Loads the ads once. The status tabs and the thumbnail shape are switched in the browser (see LibraryView),
 * so only the search box, which narrows the query itself, asks the server again.
 */
export async function LibraryPage({ collection, searchParams }: Props) {
  const [allAds, collections] = await Promise.all([getVisibleAds(), getCollections()]);

  const query = first(searchParams.q)?.trim().toLowerCase() ?? "";
  const scoped = collection ? allAds.filter((ad) => ad.collectionId === collection.id) : allAds;
  const ads = scoped.filter((ad) => ad.title.toLowerCase().includes(query));
  const thumbs = await signFrames(ads.map((ad) => ad.thumbPath));
  const saved = (await cookies()).get(RATIO_COOKIE)?.value;

  return (
    <LibraryView
      title={collection ? collection.name : "All ads"}
      isCollection={!!collection}
      ads={ads}
      scopedCount={scoped.length}
      thumbs={thumbs}
      collections={collections}
      initialRatio={isRatio(saved) ? saved : DEFAULT_RATIO}
    />
  );
}
