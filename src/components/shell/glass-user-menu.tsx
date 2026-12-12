"use client";

import { useRouter } from "next/navigation";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuGroup,
  GlassMenuItem,
  GlassMenuLabel,
  GlassMenuRadioGroup,
  GlassMenuRadioItem,
  GlassMenuSeparator,
  GlassMenuTrigger,
} from "@/components/liquid-glass/glass-menu";
import { useTheme, type Theme } from "@/components/theme";
import { initials } from "@/lib/initials";
import { getBrowserClient } from "@/lib/supabase/browser";

export function GlassUserMenu({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  async function logout() {
    await getBrowserClient().auth.signOut({ scope: "local" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <GlassMenu>
      {/* A plain row: glass here was frosted grey in dark mode, with too little contrast for the name. */}
      <GlassMenuTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-xl p-2 text-left outline-none transition-colors hover:bg-foreground/6 focus-visible:ring-2 focus-visible:ring-ring data-[popup-open]:bg-foreground/8"
        >
          <span className="sr-only">Account menu</span>
          <Avatar aria-hidden>
            <AvatarFallback className="bg-brand-subtle text-xs font-medium text-brand">{initials(name)}</AvatarFallback>
          </Avatar>
          <span aria-hidden className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{name}</span>
            <span className="block truncate text-xs text-muted-foreground">{email}</span>
          </span>
        </button>
      </GlassMenuTrigger>
      <GlassMenuContent side="top" align="start" className="min-w-60">
        <GlassMenuGroup>
          <GlassMenuLabel>Theme</GlassMenuLabel>
          <GlassMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as Theme)}>
            <GlassMenuRadioItem closeOnSelect value="light">Light</GlassMenuRadioItem>
            <GlassMenuRadioItem closeOnSelect value="dark">Dark</GlassMenuRadioItem>
            <GlassMenuRadioItem closeOnSelect value="system">System</GlassMenuRadioItem>
          </GlassMenuRadioGroup>
        </GlassMenuGroup>
        <GlassMenuSeparator />
        <GlassMenuItem onSelect={logout}>Log out</GlassMenuItem>
      </GlassMenuContent>
    </GlassMenu>
  );
}
