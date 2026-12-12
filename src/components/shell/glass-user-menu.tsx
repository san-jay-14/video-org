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
      <GlassMenuTrigger className="h-14! w-full justify-start! gap-3! bg-white/80! px-3! text-left text-neutral-900! dark:bg-[#1c2230]! dark:text-white!">
        <span className="sr-only">Account menu</span>
        <Avatar aria-hidden>
          <AvatarFallback className="bg-brand-subtle text-xs font-medium text-brand-ink">{initials(name)}</AvatarFallback>
        </Avatar>
        <span aria-hidden className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{name}</span>
          <span className="block truncate text-xs font-normal opacity-70">{email}</span>
        </span>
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
