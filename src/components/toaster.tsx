"use client";

import { useSyncExternalStore } from "react";
import { toastStore } from "@/lib/toast";

const none: never[] = [];

export function Toaster() {
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.get, () => none);
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex flex-col items-end gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.kind === "error" ? "alert" : "status"}
          className="glass-panel pointer-events-auto max-w-sm rounded-full px-5 py-3 text-sm text-popover-foreground"
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
