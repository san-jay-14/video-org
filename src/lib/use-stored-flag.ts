"use client";

import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const subscribe = (callback: () => void) => {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
};

/** A true/false setting kept in localStorage. The server render and first paint use the fallback. */
export function useStoredFlag(key: string, fallback: boolean) {
  const value = useSyncExternalStore(
    subscribe,
    () => {
      const stored = localStorage.getItem(key);
      return stored === null ? fallback : stored === "1";
    },
    () => fallback,
  );
  const set = useCallback(
    (next: boolean) => {
      localStorage.setItem(key, next ? "1" : "0");
      listeners.forEach((listener) => listener());
    },
    [key],
  );
  return [value, set] as const;
}
