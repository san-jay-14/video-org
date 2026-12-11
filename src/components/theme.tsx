"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";

export type Theme = "light" | "dark" | "system";
const KEY = "theme";

/** Runs before first paint so a dark page never flashes white. Keep in step with ThemeProvider below. */
export const themeScript = `try{var t=localStorage.getItem("${KEY}");document.documentElement.classList.toggle("dark",t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))}catch(e){}`;

const ThemeContext = createContext<{ theme: Theme; dark: boolean; setTheme: (theme: Theme) => void }>({
  theme: "system",
  dark: false,
  setTheme: () => {},
});

export const useTheme = () => useContext(ThemeContext);

// The choice lives in localStorage; these let React read it and hear about changes, including from other tabs.
const listeners = new Set<() => void>();
const subscribeStored = (callback: () => void) => {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
};
const readStored = (): Theme => {
  const stored = localStorage.getItem(KEY);
  return stored === "light" || stored === "dark" ? stored : "system";
};

const subscribeSystem = (callback: () => void) => {
  const query = matchMedia("(prefers-color-scheme: dark)");
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
};
const readSystem = () => matchMedia("(prefers-color-scheme: dark)").matches;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribeStored, readStored, () => "system" as Theme);
  const systemDark = useSyncExternalStore(subscribeSystem, readSystem, () => false);
  const dark = theme === "dark" || (theme === "system" && systemDark);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const setTheme = useCallback((next: Theme) => {
    if (next === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
    listeners.forEach((listener) => listener());
  }, []);

  return <ThemeContext.Provider value={{ theme, dark, setTheme }}>{children}</ThemeContext.Provider>;
}
