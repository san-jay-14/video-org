"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";

export type Theme = "light" | "dark" | "system";
const KEY = "theme";

/** Runs before first paint so a dark page never flashes white. Dark is the default. Keep in step with ThemeProvider below. */
export const themeScript = `try{var t=localStorage.getItem("${KEY}");document.documentElement.classList.toggle("dark",t==="system"?matchMedia("(prefers-color-scheme: dark)").matches:t!=="light")}catch(e){}`;

const ThemeContext = createContext<{ theme: Theme; dark: boolean; setTheme: (theme: Theme) => void }>({
  theme: "dark",
  dark: true,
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
  return stored === "light" || stored === "system" ? stored : "dark";
};

const subscribeSystem = (callback: () => void) => {
  const query = matchMedia("(prefers-color-scheme: dark)");
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
};
const readSystem = () => matchMedia("(prefers-color-scheme: dark)").matches;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribeStored, readStored, () => "dark" as Theme);
  const systemDark = useSyncExternalStore(subscribeSystem, readSystem, () => false);
  const dark = theme === "dark" || (theme === "system" && systemDark);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const setTheme = useCallback((next: Theme) => {
    localStorage.setItem(KEY, next);
    listeners.forEach((listener) => listener());
  }, []);

  return <ThemeContext.Provider value={{ theme, dark, setTheme }}>{children}</ThemeContext.Provider>;
}
