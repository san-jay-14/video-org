"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { GlassInput } from "@/components/liquid-glass/glass-input";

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
    <GlassInput
      type="search"
      aria-label="Search ads"
      placeholder="Search ads"
      clearLabel="Clear search"
      start={<Search />}
      value={value}
      onValueChange={setValue}
      className="w-full max-w-80"
    />
  );
}
