"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { CollectionSummary, LibraryAd } from "@/lib/library";
import { relativeTime } from "@/lib/relative-time";
import { STATUSES, isStatus } from "@/lib/status";
import { updateAd } from "@/lib/update-ad";
import { ConfirmDialog } from "./confirm-dialog";
import { FrameImage } from "./frame-image";
import { NameDialog } from "./name-dialog";
import { StatusBadge } from "./status-badge";

const NONE = "none";

export function AdCard({
  ad,
  thumbUrl,
  collections,
  aspect,
}: {
  ad: LibraryAd;
  thumbUrl?: string;
  collections: CollectionSummary[];
  aspect: string;
}) {
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function update(values: { title?: string; status?: LibraryAd["status"]; collection_id?: string | null }) {
    const problem = await updateAd(ad.id, values);
    if (problem) return toast.error(problem);
    router.refresh();
    return true;
  }

  async function rename(title: string) {
    if (await update({ title })) setRenaming(false);
  }

  async function remove() {
    const res = await fetch(`/api/ads/${ad.id}`, { method: "DELETE" });
    if (!res.ok) return toast.error("Could not delete the ad.");
    toast.success("Ad deleted.");
    router.refresh();
  }

  // Up to two cards peek out behind the front one when the ad has several versions.
  const behind = Math.min(ad.versionCount, 3) - 1;

  return (
    <div className="group relative pt-4" data-stack={behind || undefined}>
      {behind >= 2 && <div aria-hidden className="absolute inset-x-4 top-0 h-8 rounded-2xl border bg-card" />}
      {behind >= 1 && <div aria-hidden className="absolute inset-x-2 top-2 h-8 rounded-2xl border bg-card" />}
      <div className="relative rounded-2xl border bg-card shadow-[0_1px_2px_var(--shadow-color)] transition-[transform,box-shadow,border-color] duration-200 ease-(--ease-out-soft) hover:-translate-y-0.5 hover:border-border-strong hover:shadow-popover">
        <Link href={`/ads/${ad.id}`} className="block rounded-2xl">
          <FrameImage src={thumbUrl} aspect={aspect} className="rounded-t-2xl" />
          <div className="flex flex-col gap-2 p-3">
            <h3 className="truncate text-[15px] font-semibold tracking-tight">{ad.title}</h3>
            <div className="flex items-center gap-2">
              <StatusBadge status={ad.status} />
              <span className="truncate text-xs text-muted-foreground" suppressHydrationWarning>
                v{ad.latestVersion} · {relativeTime(ad.createdAt)}
              </span>
            </div>
            <p className="truncate text-xs text-muted-foreground">{ad.collectionName ?? "No collection"}</p>
          </div>
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              aria-label={`Actions for ${ad.title}`}
              className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 max-lg:opacity-100"
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="bottom" className="min-w-52">
            <DropdownMenuItem onSelect={() => setRenaming(true)}>Rename</DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>Change status</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup
                  value={ad.status}
                  onValueChange={(value) => isStatus(value) && update({ status: value })}
                >
                  {STATUSES.map((s) => (
                    <DropdownMenuRadioItem key={s.value} value={s.value}>
                      {s.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>Move to collection</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup
                  value={ad.collectionId ?? NONE}
                  onValueChange={(value) => update({ collection_id: value === NONE ? null : value })}
                >
                  <DropdownMenuRadioItem value={NONE}>No collection</DropdownMenuRadioItem>
                  {collections.map((c) => (
                    <DropdownMenuRadioItem key={c.id} value={c.id}>
                      {c.name}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {renaming && (
          <NameDialog
            open
            onOpenChange={setRenaming}
            title="Rename ad"
            label="Title"
            initial={ad.title}
            submitLabel="Rename"
            maxLength={120}
            onSubmit={rename}
          />
        )}
        <ConfirmDialog
          open={deleting}
          onOpenChange={setDeleting}
          title={`Delete "${ad.title}"?`}
          description="This removes every version, the video files and all comments. It cannot be undone."
          confirmLabel="Delete ad"
          onConfirm={remove}
        />
      </div>
    </div>
  );
}
