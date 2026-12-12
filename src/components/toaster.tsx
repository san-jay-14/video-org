"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import { toastWanted } from "@/lib/toast";

const GlassToaster = dynamic(() => import("@/components/liquid-glass/glass-toast").then((m) => m.GlassToaster), {
  ssr: false,
});

export function Toaster() {
  const wanted = useSyncExternalStore(toastWanted.subscribe, toastWanted.get, () => false);
  return wanted ? <GlassToaster side="bottom" align="end" /> : null;
}
