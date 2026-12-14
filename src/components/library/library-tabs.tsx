"use client";

import { useSearchParams } from "next/navigation";
import { Segmented } from "@/components/ui/segmented";
import { STATUSES } from "@/lib/status";

export function LibraryTabs() {
  const params = useSearchParams();

  // Next.js keeps useSearchParams in step with the browser history, so this changes the view without asking the server.
  function onChange(value: string) {
    const next = new URLSearchParams(params.toString());
    if (value === "all") next.delete("status");
    else next.set("status", value);
    window.history.pushState(null, "", next.size ? `?${next}` : window.location.pathname);
  }

  return (
    <Segmented
      aria-label="Filter by status"
      value={params.get("status") ?? "all"}
      onValueChange={onChange}
      options={[{ value: "all", label: "All" }, ...STATUSES.map((s) => ({ value: s.value, label: s.tab }))]}
    />
  );
}
