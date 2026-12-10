"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
    <Tabs value={params.get("status") ?? "all"} onValueChange={onChange}>
      <TabsList variant="line" aria-label="Filter by status">
        {/* There are no tab panels, so the default aria-controls would point at nothing. */}
        <TabsTrigger value="all" aria-controls={undefined}>
          All
        </TabsTrigger>
        {STATUSES.map((s) => (
          <TabsTrigger key={s.value} value={s.value} aria-controls={undefined}>
            {s.tab}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
