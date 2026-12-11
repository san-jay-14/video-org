/** Shapes the library can show thumbnails in. `min` is the narrowest a card may get in the grid. */
export const FRAME_RATIOS = [
  { value: "16:9", label: "16:9 landscape", min: 280 },
  { value: "4:3", label: "4:3", min: 260 },
  { value: "1:1", label: "1:1 square", min: 220 },
  { value: "4:5", label: "4:5 portrait", min: 200 },
  { value: "9:16", label: "9:16 vertical", min: 170 },
] as const;

export type FrameRatio = (typeof FRAME_RATIOS)[number]["value"];

export const DEFAULT_RATIO: FrameRatio = "16:9";
export const RATIO_COOKIE = "library-ratio";

export const isRatio = (value: unknown): value is FrameRatio => FRAME_RATIOS.some((r) => r.value === value);

export const ratioInfo = (ratio: FrameRatio) => FRAME_RATIOS.find((r) => r.value === ratio)!;

/** The CSS aspect-ratio for a value like "9:16". */
export const aspectOf = (ratio: FrameRatio) => ratio.replace(":", " / ");
