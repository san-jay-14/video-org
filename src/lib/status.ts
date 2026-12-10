import type { Database } from "@/lib/db-types";

export type AdStatus = Database["public"]["Enums"]["ad_status"];

export const STATUSES: { value: AdStatus; label: string; tab: string }[] = [
  { value: "idea", label: "Idea", tab: "Ideas" },
  { value: "in_progress", label: "In progress", tab: "In progress" },
  { value: "approved", label: "Approved", tab: "Approved" },
];

export const statusLabel = (status: AdStatus) => STATUSES.find((s) => s.value === status)!.label;

export const isStatus = (value: unknown): value is AdStatus => STATUSES.some((s) => s.value === value);
