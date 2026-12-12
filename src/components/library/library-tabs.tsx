"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { GlassTabs } from "@/components/liquid-glass";
import { STATUSES } from "@/lib/status";

export function LibraryTabs() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function onChange(value: string) {
    const next = new URLSearchParams(params.toString());
    if (value === "all") next.delete("status");
    else next.set("status", value);
    router.push(next.size ? `${pathname}?${next}` : pathname);
  }

  return (
    <GlassTabs
      aria-label="Filter by status"
      value={params.get("status") ?? "all"}
      onValueChange={onChange}
      options={[{ value: "all", label: "All" }, ...STATUSES.map((s) => ({ value: s.value, label: s.tab }))]}
    />
  );
}
