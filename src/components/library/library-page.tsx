import { cookies } from "next/headers";
import { UploadButton } from "@/components/upload/upload-provider";
import { AdCard } from "@/components/library/ad-card";
import { LibraryTabs } from "@/components/library/library-tabs";
import { RatioSelect } from "@/components/library/ratio-select";
import { DEFAULT_RATIO, RATIO_COOKIE, aspectOf, isRatio, ratioInfo } from "@/lib/frame-ratio";
import { getCollections, getVisibleAds, signFrames } from "@/lib/library";
import { isStatus } from "@/lib/status";

type Props = {
  collection?: { id: string; name: string };
  searchParams: { [key: string]: string | string[] | undefined };
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export async function LibraryPage({ collection, searchParams }: Props) {
  const [allAds, collections] = await Promise.all([getVisibleAds(), getCollections()]);

  const status = first(searchParams.status);
  const query = first(searchParams.q)?.trim().toLowerCase() ?? "";
  const scoped = collection ? allAds.filter((ad) => ad.collectionId === collection.id) : allAds;
  const ads = scoped.filter(
    (ad) => (!isStatus(status) || ad.status === status) && ad.title.toLowerCase().includes(query),
  );
  const thumbs = await signFrames(ads.map((ad) => ad.thumbPath));
  const saved = (await cookies()).get(RATIO_COOKIE)?.value;
  const ratio = isRatio(saved) ? saved : DEFAULT_RATIO;

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-6 lg:px-8">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          {collection && <p className="text-muted-foreground">Collections</p>}
          <h1 className="truncate text-3xl font-semibold tracking-tight">{collection ? collection.name : "All ads"}</h1>
          <p className="text-sm text-muted-foreground tabular-nums">
            {ads.length} {ads.length === 1 ? "ad" : "ads"}
            {ads.length !== scoped.length && ` of ${scoped.length}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <LibraryTabs />
          <RatioSelect value={ratio} />
        </div>
      </div>

      {ads.length ? (
        <div
          className="grid gap-x-6 gap-y-4"
          style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${ratioInfo(ratio).min}px, 1fr))` }}
        >
          {ads.map((ad) => (
            <AdCard
              key={ad.id}
              ad={ad}
              thumbUrl={ad.thumbPath ? thumbs[ad.thumbPath] : undefined}
              collections={collections}
              aspect={aspectOf(ratio)}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed py-20 text-center">
          <p className="text-muted-foreground">
            {scoped.length ? "No ads match your filters." : "No ads here yet."}
          </p>
          {!scoped.length && <UploadButton />}
        </div>
      )}
    </div>
  );
}
