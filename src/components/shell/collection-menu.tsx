"use client";

import dynamic from "next/dynamic";
import { MoreHorizontal } from "lucide-react";
import { useGlass } from "@/components/glass-context";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

// Loaded on demand: pages with glass off never download the glass engine.
const GlassCollectionMenu = dynamic(() => import("./glass-collection-menu").then((m) => m.GlassCollectionMenu));

type Props = { name: string; onRename: () => void; onDelete: () => void };

export function CollectionMenu({ name, onRename, onDelete }: Props) {
  if (useGlass()) return <GlassCollectionMenu name={name} onRename={onRename} onDelete={onDelete} />;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Actions for ${name}`}
          className="shrink-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 max-lg:opacity-100"
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onRename}>Rename</DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
