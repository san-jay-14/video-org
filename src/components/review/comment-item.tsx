"use client";

import { memo, useState } from "react";
import dynamic from "next/dynamic";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Comment } from "@/lib/comments-reducer";
import { initials } from "@/lib/initials";
import { relativeTime } from "@/lib/relative-time";
import { formatTimecode } from "@/lib/timecode";
import { cn } from "@/lib/utils";
import { CommentText } from "./comment-text";
import { MentionTextarea } from "./mention-textarea";

// Glass code loads only when someone asks to delete a note.
const ConfirmDialog = dynamic(() => import("@/components/library/confirm-dialog").then((m) => m.ConfirmDialog));

export type CommentActions = {
  seek: (seconds: number) => void;
  openFrame: (url: string) => void;
  reply: (parentId: string, body: string) => void;
  update: (id: string, patch: { body?: string; resolved?: boolean }) => void;
  remove: (id: string) => void;
  retry: (id: string) => void;
};

type Props = {
  comment: Comment;
  replies: Comment[];
  meId: string;
  active: boolean;
  actions: CommentActions;
};

export const CommentItem = memo(function CommentItem({ comment, replies, meId, active, actions }: Props) {
  const [replying, setReplying] = useState(false);
  return (
    <li
      id={`comment-${comment.id}`}
      data-active={active}
      data-resolved={comment.resolved}
      className={cn(
        "border-b border-l-2 border-l-transparent px-4 py-3 data-[active=true]:border-l-brand data-[active=true]:bg-brand-subtle",
        comment.resolved && "opacity-70",
      )}
    >
      <CommentBody comment={comment} meId={meId} actions={actions} top>
        <Button variant="ghost" size="xs" onClick={() => setReplying((open) => !open)}>
          Reply
        </Button>
        <Button variant="ghost" size="xs" onClick={() => actions.update(comment.id, { resolved: !comment.resolved })}>
          {comment.resolved ? "Reopen" : "Resolve"}
        </Button>
      </CommentBody>

      {replies.length > 0 && (
        <ul className="mt-3 ml-3 flex flex-col gap-3 border-l pl-3">
          {replies.map((reply) => (
            <li key={reply.id} id={`comment-${reply.id}`}>
              <CommentBody comment={reply} meId={meId} actions={actions} />
            </li>
          ))}
        </ul>
      )}

      {replying && (
        <ReplyBox
          onSend={(body) => {
            actions.reply(comment.id, body);
            setReplying(false);
          }}
          onCancel={() => setReplying(false)}
        />
      )}
    </li>
  );
});

function CommentBody({
  comment,
  meId,
  actions,
  top,
  children,
}: {
  comment: Comment;
  meId: string;
  actions: CommentActions;
  top?: boolean;
  children?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const mine = comment.authorId === meId;
  const saved = comment.status === "saved";

  return (
    <div className="flex gap-2">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-subtle text-[10px] font-semibold text-brand-ink">
        {initials(comment.authorName)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-sm">
          <span className="truncate font-medium">{comment.authorName}</span>
          {top && comment.timestampSec === null && (
            <span className="rounded-sm bg-subtle px-1.5 py-0.5 text-xs font-medium text-muted-foreground">General</span>
          )}
          {top && comment.timestampSec !== null && (
            <button
              type="button"
              onClick={() => actions.seek(comment.timestampSec!)}
              className="rounded-sm bg-brand-subtle px-1.5 py-0.5 text-xs font-medium tabular-nums text-brand-ink hover:bg-brand hover:text-primary-foreground"
            >
              {formatTimecode(comment.timestampSec)}
            </button>
          )}
          <span className="ml-auto shrink-0 text-xs text-muted-foreground">
            {saved ? relativeTime(comment.createdAt) : comment.status === "pending" ? "Sending" : ""}
          </span>
          {mine && saved && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-xs" aria-label="Note options">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setEditing(true)}>Edit</DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {top && comment.framePath && (
          <button
            type="button"
            disabled={!comment.frameUrl}
            aria-label="Enlarge frame"
            onClick={() => comment.frameUrl && actions.openFrame(comment.frameUrl)}
            className="mt-2 block aspect-video w-24 overflow-hidden rounded-sm border bg-subtle"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {comment.frameUrl && <img src={comment.frameUrl} alt="Frame at the time of the note" className="size-full object-cover" />}
          </button>
        )}

        {editing ? (
          <EditBox
            initial={comment.body}
            onSave={(body) => {
              actions.update(comment.id, { body });
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <CommentText body={comment.body} />
        )}

        {comment.status === "failed" ? (
          <p className="mt-1 flex items-center gap-2 text-xs text-destructive" role="status">
            Not sent.
            <Button variant="outline" size="xs" onClick={() => actions.retry(comment.id)}>
              Retry
            </Button>
          </p>
        ) : (
          saved && !editing && <div className="mt-1 -ml-2 flex items-center">{children}</div>
        )}
      </div>

      {confirmDelete && (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title="Delete this note?"
          description={top ? "Its replies are deleted too. This can't be undone." : "This can't be undone."}
          confirmLabel="Delete"
          onConfirm={() => actions.remove(comment.id)}
        />
      )}
    </div>
  );
}

function submitOnEnter(send: () => void, cancel: () => void) {
  return (event: React.KeyboardEvent) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    } else if (event.key === "Escape") {
      event.stopPropagation();
      cancel();
    }
  };
}

function ReplyBox({ onSend, onCancel }: { onSend: (body: string) => void; onCancel: () => void }) {
  const [value, setValue] = useState("");
  const send = () => value.trim() && onSend(value.trim());
  return (
    <div className="mt-3 ml-8 flex flex-col gap-2">
      <MentionTextarea
        autoFocus
        aria-label="Reply"
        placeholder="Write a reply"
        placement="below"
        rows={2}
        value={value}
        onValueChange={setValue}
        onKeyDown={submitOnEnter(send, onCancel)}
      />
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" disabled={!value.trim()} onClick={send}>
          Reply
        </Button>
      </div>
    </div>
  );
}

function EditBox({ initial, onSave, onCancel }: { initial: string; onSave: (body: string) => void; onCancel: () => void }) {
  const [value, setValue] = useState(initial);
  const save = () => value.trim() && onSave(value.trim());
  return (
    <div className="mt-1 flex flex-col gap-2">
      <MentionTextarea
        autoFocus
        aria-label="Edit note"
        placement="below"
        rows={2}
        value={value}
        onValueChange={setValue}
        onKeyDown={submitOnEnter(save, onCancel)}
      />
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" disabled={!value.trim()} onClick={save}>
          Save
        </Button>
      </div>
    </div>
  );
}
