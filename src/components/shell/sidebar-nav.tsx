"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Folder, Library, MoreHorizontal, Plus } from "lucide-react";
import { toast } from "@/lib/toast";
import { ConfirmDialog } from "@/components/library/confirm-dialog";
import { NameDialog } from "@/components/library/name-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { CollectionSummary } from "@/lib/library";
import { getBrowserClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

const linkClass = (active: boolean) =>
  cn(
    "flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2.5 py-2 transition-colors",
    active ? "bg-brand-subtle font-medium text-brand" : "text-foreground hover:bg-foreground/6",
  );

export function SidebarNav({
  collections,
  total,
  onNavigate,
}: {
  collections: CollectionSummary[];
  total: number;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = getBrowserClient();
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<CollectionSummary | null>(null);
  const [deleting, setDeleting] = useState<CollectionSummary | null>(null);
  const newName = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);

  // Enter and the blur caused by unmounting the field both call this; only the first may insert.
  async function create() {
    if (submitting.current) return;
    submitting.current = true;
    const name = newName.current?.value.trim();
    setCreating(false);
    try {
      if (!name) return;
      const { data, error } = await supabase.from("collections").insert({ name }).select("id").single();
      if (error) return void toast.error("Could not create the collection.");
      router.refresh();
      router.push(`/collections/${data.id}`);
      onNavigate?.();
    } finally {
      submitting.current = false;
    }
  }

  function onNewKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") create();
    if (event.key === "Escape") setCreating(false);
  }

  async function rename(name: string) {
    if (!renaming) return;
    const { error } = await supabase.from("collections").update({ name }).eq("id", renaming.id);
    if (error) return void toast.error("Could not rename the collection.");
    setRenaming(null);
    router.refresh();
  }

  async function remove() {
    if (!deleting) return;
    const { error } = await supabase.from("collections").delete().eq("id", deleting.id);
    if (error) return void toast.error("Could not delete the collection.");
    const wasOpen = pathname === `/collections/${deleting.id}`;
    setDeleting(null);
    if (wasOpen) router.replace("/");
    router.refresh();
  }

  return (
    <nav aria-label="Library" className="flex flex-col gap-1 p-3">
      <div className="flex">
        <Link href="/" onClick={onNavigate} className={linkClass(pathname === "/")}>
          <Library className="size-4" />
          <span className="flex-1">All ads</span>
          <span className="text-muted-foreground tabular-nums">{total}</span>
        </Link>
      </div>

      <div className="mt-4 mb-1 px-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Collections
      </div>

      {collections.map((collection) => {
        const active = pathname === `/collections/${collection.id}`;
        return (
          <div key={collection.id} className="group flex items-center gap-0.5">
            <Link
              href={`/collections/${collection.id}`}
              onClick={onNavigate}
              className={linkClass(active)}
            >
              <Folder className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{collection.name}</span>
              <span className="text-muted-foreground tabular-nums">{collection.count}</span>
            </Link>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Actions for ${collection.name}`}
                  className="shrink-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 max-lg:opacity-100"
                >
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setRenaming(collection)}>Rename</DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(collection)}>
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      })}

      {creating ? (
        <Input
          ref={newName}
          aria-label="New collection name"
          placeholder="Collection name"
          maxLength={80}
          autoFocus
          onKeyDown={onNewKeyDown}
          onBlur={create}
          className="h-8"
        />
      ) : (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
        >
          <Plus className="size-4" />
          New collection
        </button>
      )}

      {renaming && (
        <NameDialog
          open
          onOpenChange={(open) => !open && setRenaming(null)}
          title="Rename collection"
          label="Name"
          initial={renaming.name}
          submitLabel="Rename"
          maxLength={80}
          onSubmit={rename}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete "${deleting?.name ?? ""}"?`}
        description="The ads in this collection are kept. They move to No collection and stay in All ads."
        confirmLabel="Delete collection"
        onConfirm={remove}
      />
    </nav>
  );
}
