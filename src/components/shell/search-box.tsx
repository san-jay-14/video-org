"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export function SearchBox() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = useState(params.get("q") ?? "");
  const lastPushed = useRef(params.get("q") ?? "");

  useEffect(() => {
    const timer = setTimeout(() => {
      const query = value.trim();
      if (query === lastPushed.current) return;
      lastPushed.current = query;
      const next = new URLSearchParams(params.toString());
      if (query) next.set("q", query);
      else next.delete("q");
      router.replace(next.size ? `${pathname}?${next}` : pathname);
    }, 250);
    return () => clearTimeout(timer);
  }, [value, params, pathname, router]);

  return (
    <div className="relative w-full max-w-80">
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        aria-label="Search ads"
        placeholder="Search ads"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="h-9 pl-8"
      />
    </div>
  );
}
