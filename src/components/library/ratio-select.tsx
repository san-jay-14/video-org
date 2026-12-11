"use client";

import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FRAME_RATIOS, RATIO_COOKIE, isRatio, type FrameRatio } from "@/lib/frame-ratio";

const YEAR = 60 * 60 * 24 * 365;

/** The thumbnail shape is a viewing preference. It lives in a cookie so the server renders it with no flash. */
export function RatioSelect({ value }: { value: FrameRatio }) {
  const router = useRouter();

  function onChange(next: string) {
    if (!isRatio(next)) return;
    document.cookie = `${RATIO_COOKIE}=${encodeURIComponent(next)}; path=/; max-age=${YEAR}; samesite=lax`;
    router.refresh();
  }

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label="Thumbnail shape" className="w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {FRAME_RATIOS.map((r) => (
          <SelectItem key={r.value} value={r.value}>
            {r.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
