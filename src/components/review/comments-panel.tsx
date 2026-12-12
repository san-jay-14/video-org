"use client";

import { useMemo } from "react";
import { Select } from "@/components/ui/select";
import type { Thread } from "@/lib/comments-reducer";
import { CommentItem, type CommentActions } from "./comment-item";
import { Composer, type Attachment } from "./composer";

export type Filter = "open" | "all";

type Props = {
  threads: Thread[];
  filter: Filter;
  onFilterChange: (filter: Filter) => void;
  highlightId: string | null;
  meId: string;
  actions: CommentActions;
  attachment: Attachment | null;
  onAttachFrame: () => void;
  onDetachFrame: () => void;
  onSubmitNote: (body: string) => void;
};

export function CommentsPanel({
  threads,
  filter,
  onFilterChange,
  highlightId,
  meId,
  actions,
  attachment,
  onAttachFrame,
  onDetachFrame,
  onSubmitNote,
}: Props) {
  const visible = useMemo(() => (filter === "open" ? threads.filter((t) => !t.comment.resolved) : threads), [threads, filter]);

  return (
    <aside aria-label="Comments" className="flex min-h-0 flex-col border-t lg:border-t-0 lg:border-l">
      <div className="flex h-16 shrink-0 items-center justify-between border-b px-4">
        <h2 className="text-sm font-semibold">Comments</h2>
        <Select
          label="Filter comments"
          hideLabel
          value={filter}
          onValueChange={(value) => onFilterChange(value as Filter)}
          options={[
            { value: "open", label: "Open" },
            { value: "all", label: "All" },
          ]}
          className="w-28!"
        />
      </div>

      <div className="min-h-48 flex-1 overflow-y-auto">
        {visible.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            {threads.length === 0 ? "No notes yet. Press C while watching to pin one to a frame." : "No open notes."}
          </p>
        ) : (
          <ul>
            {visible.map(({ comment, replies }) => (
              <CommentItem
                key={comment.id}
                comment={comment}
                replies={replies}
                meId={meId}
                active={comment.id === highlightId}
                actions={actions}
              />
            ))}
          </ul>
        )}
      </div>

      <Composer attachment={attachment} onAttach={onAttachFrame} onDetach={onDetachFrame} onSubmit={onSubmitNote} />
    </aside>
  );
}
