"use client";

import { Select } from "@/components/ui/select";
import { FRAME_RATIOS, RATIO_COOKIE, isRatio, type FrameRatio } from "@/lib/frame-ratio";

const YEAR = 60 * 60 * 24 * 365;

/** The thumbnail shape is a viewing preference. The cookie lets the server render it with no flash on the next visit. */
export function RatioSelect({ value, onChange }: { value: FrameRatio; onChange: (ratio: FrameRatio) => void }) {
  function change(next: string) {
    if (!isRatio(next)) return;
    document.cookie = `${RATIO_COOKIE}=${encodeURIComponent(next)}; path=/; max-age=${YEAR}; samesite=lax`;
    onChange(next);
  }

  return (
    <Select
      label="Thumbnail shape"
      value={value}
      onValueChange={change}
      options={FRAME_RATIOS.map((r) => ({ value: r.value, label: r.label }))}
      className="w-48!"
    />
  );
}
