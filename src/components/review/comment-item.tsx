"use client";

import { memo, useState } from "react";
import dynamic from "next/dynamic";
import { Check, Link2, MessageSquareText, MoreHorizontal, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Comment } from "@/lib/comments-reducer";
import { initials } from "@/lib/initials";
import { relativeTime } from "@/lib/relative-time";
import { formatTimecode } from "@/lib/timecode";
import { cn } from "@/lib/utils";
import { CommentText } from "./comment-text";
import { MentionTextarea } from "./mention-textarea";

// Loaded when someone asks to delete a note.
const ConfirmDialog = dynamic(() => import("@/components/library/confirm-dialog").then((m) => m.ConfirmDialog));

export type CommentActions = {
  seek: (seconds: number) => void;
  openFrame: (url: string) => void;
  reply: (parentId: string, body: string) => void;
  update: (id: string, patch: { body?: string; resolved?: boolean }) => void;
  remove: (id: string) => void;
  retry: (id: string) => void;
  copyLink: (id: string) => void;
  /** Filters the list to a #tag clicked in a note. */
  tag: (tag: string) => void;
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
  const [expanded, setExpanded] = useState(false);
  // Long threads show the latest two replies and fold the rest.
  const folded = replies.length > 3 && !expanded ? replies.length - 2 : 0;
  return (
    <li
      id={`comment-${comment.id}`}
      data-active={active}
      data-resolved={comment.resolved}
      className={cn(
        "group/item relative border-l-[3px] border-l-transparent px-4 py-2 transition-colors duration-150 hover:bg-foreground/[0.05] data-[active=true]:border-l-brand data-[active=true]:bg-brand-subtle",
        comment.resolved && "opacity-70",
      )}
    >
      <CommentBody comment={comment} meId={meId} actions={actions} top onReply={() => setReplying((open) => !open)} />

      {replies.length > 0 && (
        <ul className="mt-2 ml-11 flex flex-col gap-2">
          <li className="-mb-0.5 text-xs font-semibold text-brand-ink">
            {replies.length} {replies.length === 1 ? "reply" : "replies"}
          </li>
          {folded > 0 && (
            <li>
              <Button variant="ghost" size="xs" className="-ml-2" onClick={() => setExpanded(true)}>
                Show {folded} earlier replies
              </Button>
            </li>
          )}
          {replies.slice(folded).map((reply) => (
            <li key={reply.id} id={`comment-${reply.id}`} className="relative">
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
  onReply,
}: {
  comment: Comment;
  meId: string;
  actions: CommentActions;
  top?: boolean;
  onReply?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const mine = comment.authorId === meId;
  const saved = comment.status === "saved";

  return (
    <div className="flex gap-3">
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-lg text-xs font-semibold",
          mine ? "bg-brand-subtle text-brand-ink" : "bg-violet-subtle text-violet-ink",
        )}
      >
        {initials(comment.authorName)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
          <span className="truncate font-bold">{comment.authorName}</span>
          {mine && <span className="text-xs text-muted-foreground">You</span>}
          {top && comment.timestampSec === null && (
            <span className="rounded-md bg-subtle px-1.5 py-0.5 text-xs font-medium text-muted-foreground">General</span>
          )}
          {top && comment.timestampSec !== null && (
            <button
              type="button"
              onClick={() => actions.seek(comment.timestampSec!)}
              className="rounded-md bg-brand-subtle px-1.5 py-0.5 text-xs font-semibold tabular-nums text-brand-ink transition-colors duration-150 hover:bg-brand hover:text-primary-foreground"
            >
              {formatTimecode(comment.timestampSec)}
            </button>
          )}
          {top && comment.resolved && (
            <span className="inline-flex items-center gap-1 rounded-md bg-status-approved-bg px-1.5 py-0.5 text-xs font-medium text-status-approved">
              <Check className="size-3" />
              Resolved
            </span>
          )}
          <span
            className="shrink-0 text-xs text-muted-foreground"
            // The exact time is worked out on first hover, not for every row on load.
            onMouseEnter={(event) => {
              event.currentTarget.title ||= new Date(comment.createdAt).toLocaleString();
            }}
            suppressHydrationWarning
          >
            {saved ? relativeTime(comment.createdAt) : comment.status === "pending" ? "Sending" : ""}
          </span>
        </div>

        {saved && !editing && (
          <div
            role="toolbar"
            aria-label="Note actions"
            className="absolute -top-3.5 right-3 z-10 flex items-center gap-px rounded-lg border border-(--glass-edge) bg-popover p-0.5 opacity-0 shadow-md transition-opacity duration-100 group-hover/item:opacity-100 focus-within:opacity-100 max-lg:opacity-100"
          >
            {top && (
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={comment.resolved ? "Reopen" : "Resolve"}
                title={comment.resolved ? "Reopen" : "Mark as resolved"}
                onClick={() => actions.update(comment.id, { resolved: !comment.resolved })}
              >
                {comment.resolved ? <RotateCcw /> : <Check />}
              </Button>
            )}
            {top && (
              <Button variant="ghost" size="icon-xs" aria-label="Reply" title="Reply in thread" onClick={onReply}>
                <MessageSquareText />
              </Button>
            )}
            <Button variant="ghost" size="icon-xs" aria-label="Copy link" title="Copy link" onClick={() => actions.copyLink(comment.id)}>
              <Link2 />
            </Button>
            {mine && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-xs" aria-label="Note options" title="More actions">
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
        )}

        {top && comment.framePath && (
          <button
            type="button"
            disabled={!comment.frameUrl}
            aria-label="Enlarge frame"
            onClick={() => comment.frameUrl && actions.openFrame(comment.frameUrl)}
            className="mt-2 block aspect-video w-32 overflow-hidden rounded-lg border bg-black transition-[border-color,transform] duration-200 hover:scale-[1.02] hover:border-hover"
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
          <CommentText body={comment.body} onSeek={actions.seek} onTag={actions.tag} />
        )}

        {comment.status === "failed" ? (
          <p className="mt-1 flex items-center gap-2 text-xs text-destructive" role="status">
            Not sent.
            <Button variant="outline" size="xs" onClick={() => actions.retry(comment.id)}>
              Retry
            </Button>
          </p>
        ) : (
          null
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
