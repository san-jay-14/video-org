"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { CollectionSummary } from "@/lib/library";
import { UploadButton } from "@/components/upload/upload-provider";

import { SearchBox } from "./search-box";
import { SidebarNav } from "./sidebar-nav";
import { UserMenu } from "./user-menu";

type Props = {
  appName: string;
  collections: CollectionSummary[];
  total: number;
  user: { name: string; email: string };
  children: ReactNode;
};

export function AppShell({ appName, collections, total, user, children }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  // Search filters the library, so the review page has nothing for it to do.
  const onReview = usePathname().startsWith("/ads/");
  const showSearch = !onReview;
  const account = <UserMenu name={user.name} email={user.email} />;
  const brand = (
    <Link href="/" className="group flex items-center gap-2.5 px-5 text-[17px] font-semibold tracking-tight">
      <span aria-hidden className="grid size-6 place-items-center rounded-md bg-(image:--grad-brand) transition-[filter] group-hover:brightness-110">
        <span className="size-0 border-y-[5px] border-l-[8px] border-y-transparent border-l-primary-foreground" />
      </span>
      {appName}
    </Link>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="chrome sticky top-0 hidden h-screen flex-col border-r border-white/10 bg-(image:--chrome-side) lg:flex">
        <div className="flex h-16 shrink-0 items-center">{brand}</div>
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <SidebarNav collections={collections} total={total} />
        </div>
        <div className="shrink-0 border-t p-3">{account}</div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className={cn("chrome sticky top-0 z-10 flex h-16 shrink-0 items-center gap-3 border-b border-white/10 bg-(image:--chrome-top) px-4 lg:px-6", onReview && "lg:hidden")}>
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="chrome w-[260px] bg-(image:--chrome-side) p-0">
              <SheetTitle className="flex h-16 shrink-0 items-center px-5">{appName}</SheetTitle>
              <SheetDescription className="sr-only">Navigate collections</SheetDescription>
              <div className="min-h-0 flex-1 overflow-y-auto">
                <SidebarNav collections={collections} total={total} onNavigate={() => setMenuOpen(false)} />
              </div>
              <div className="shrink-0 border-t p-3">{account}</div>
            </SheetContent>
          </Sheet>
          {showSearch && <SearchBox />}
          {!onReview && (
            <div className="ml-auto">
              <UploadButton />
            </div>
          )}
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
