"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme, type Theme } from "@/components/theme";
import { useGlass } from "@/components/glass-context";
import { initials } from "@/lib/initials";
import { getBrowserClient } from "@/lib/supabase/browser";

// Loaded on demand: pages with glass off never download the glass engine.
const GlassUserMenu = dynamic(() => import("./glass-user-menu").then((m) => m.GlassUserMenu));

function PlainUserMenu({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  async function logout() {
    await getBrowserClient().auth.signOut({ scope: "local" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-3 rounded-md p-2 text-left transition-colors hover:bg-border/60 data-[state=open]:bg-border/60">
        <span className="sr-only">Account menu</span>
        <Avatar aria-hidden>
          <AvatarFallback className="bg-brand-subtle text-xs font-medium text-brand-ink">
            {initials(name)}
          </AvatarFallback>
        </Avatar>
        <span aria-hidden className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{name}</span>
          <span className="block truncate text-xs text-muted-foreground">{email}</span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="min-w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="font-medium text-foreground">{name}</div>
          <div className="text-muted-foreground">{email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as Theme)}>
          <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">System</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={logout}>Log out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function UserMenu(props: { name: string; email: string }) {
  return useGlass() ? <GlassUserMenu {...props} /> : <PlainUserMenu {...props} />;
}
