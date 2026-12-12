"use client";

import { MoreHorizontal } from "lucide-react";
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuItem,
  GlassMenuTrigger,
} from "@/components/liquid-glass/glass-menu";

type Props = { name: string; onRename: () => void; onDelete: () => void };

export function GlassCollectionMenu({ name, onRename, onDelete }: Props) {
  return (
    <GlassMenu>
      <GlassMenuTrigger
        aria-label={`Actions for ${name}`}
        className="size-9! shrink-0 px-0! opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[popup-open]:opacity-100 max-lg:opacity-100"
      >
        <MoreHorizontal />
      </GlassMenuTrigger>
      <GlassMenuContent align="end" side="bottom" className="w-44">
        <GlassMenuItem onSelect={onRename}>Rename</GlassMenuItem>
        <GlassMenuItem destructive onSelect={onDelete}>
          Delete
        </GlassMenuItem>
      </GlassMenuContent>
    </GlassMenu>
  );
}
