import { UploadButton } from "@/components/upload/upload-provider";
import { AdCard } from "@/components/library/ad-card";
import { LibraryTabs } from "@/components/library/library-tabs";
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

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-6 lg:px-8">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          {collection && <p className="text-muted-foreground">Collections</p>}
          <h1 className="truncate text-2xl font-semibold">{collection ? collection.name : "All ads"}</h1>
        </div>
        <LibraryTabs />
      </div>

      {ads.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-6">
          {ads.map((ad) => (
            <AdCard
              key={ad.id}
              ad={ad}
              thumbUrl={ad.thumbPath ? thumbs[ad.thumbPath] : undefined}
              collections={collections}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <p className="text-muted-foreground">
            {scoped.length ? "No ads match your filters." : "No ads here yet."}
          </p>
          {!scoped.length && <UploadButton />}
        </div>
      )}
    </div>
  );
}
