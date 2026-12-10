"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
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
  const brand = (
    <Link href="/" className="px-5 text-base font-semibold">
      {appName}
    </Link>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col overflow-y-auto border-r bg-subtle lg:flex">
        <div className="flex h-14 shrink-0 items-center">{brand}</div>
        <SidebarNav collections={collections} total={total} />
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4 lg:px-6">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[260px] bg-subtle p-0">
              <SheetTitle className="flex h-14 items-center px-5">{appName}</SheetTitle>
              <SheetDescription className="sr-only">Navigate collections</SheetDescription>
              <SidebarNav collections={collections} total={total} onNavigate={() => setMenuOpen(false)} />
            </SheetContent>
          </Sheet>
          <SearchBox />
          <div className="ml-auto flex items-center gap-3">
            <UploadButton />
            <UserMenu name={user.name} email={user.email} />
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
