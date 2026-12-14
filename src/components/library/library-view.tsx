"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { UploadButton } from "@/components/upload/upload-provider";
import { AdCard } from "@/components/library/ad-card";
import { LibraryTabs } from "@/components/library/library-tabs";
import { RatioSelect } from "@/components/library/ratio-select";
import { aspectOf, ratioInfo, type FrameRatio } from "@/lib/frame-ratio";
import type { CollectionSummary, LibraryAd } from "@/lib/library";
import { isStatus } from "@/lib/status";

export function LibraryView({
  title,
  isCollection,
  ads,
  scopedCount,
  thumbs,
  collections,
  initialRatio,
}: {
  title: string;
  isCollection: boolean;
  ads: LibraryAd[];
  scopedCount: number;
  thumbs: Record<string, string>;
  collections: CollectionSummary[];
  initialRatio: FrameRatio;
}) {
  const [ratio, setRatio] = useState(initialRatio);
  const status = useSearchParams().get("status");
  const shown = isStatus(status) ? ads.filter((ad) => ad.status === status) : ads;

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-6 lg:px-8">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          {isCollection && <p className="text-muted-foreground">Collections</p>}
          <h1 className="truncate text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground tabular-nums">
            {shown.length} {shown.length === 1 ? "ad" : "ads"}
            {shown.length !== scopedCount && ` of ${scopedCount}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <LibraryTabs />
          <RatioSelect value={ratio} onChange={setRatio} />
        </div>
      </div>

      {shown.length ? (
        <div
          className="grid gap-x-6 gap-y-4"
          style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${ratioInfo(ratio).min}px, 1fr))` }}
        >
          {shown.map((ad) => (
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
          <p className="text-muted-foreground">{scopedCount ? "No ads match your filters." : "No ads here yet."}</p>
          {!scopedCount && <UploadButton />}
        </div>
      )}
    </div>
  );
}
