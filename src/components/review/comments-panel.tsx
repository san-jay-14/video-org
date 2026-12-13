"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowDownUp, ArrowUp, Keyboard, LocateFixed, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { Thread } from "@/lib/comments-reducer";
import { FILTERS, isFilter, selectView, tagCounts, type ViewFilter, type ViewSort } from "@/lib/comment-view";
import { initials } from "@/lib/initials";
import { typingLabel } from "@/lib/presence";
import { formatTimecode } from "@/lib/timecode";
import { useStoredFlag } from "@/lib/use-stored-flag";
import { cn } from "@/lib/utils";
import { CommentItem, type CommentActions } from "./comment-item";
import { Composer, type Attachment } from "./composer";
import { usePresence } from "./use-presence";

export type Filter = ViewFilter;

type Props = {
  versionId: string;
  threads: Thread[];
  filter: Filter;
  onFilterChange: (filter: Filter) => void;
  highlightId: string | null;
  /** True when the highlight came from a click or a deep link rather than from playback. */
  highlightPinned: boolean;
  me: { id: string; name: string };
  actions: Omit<CommentActions, "tag">;
  attachment: Attachment | null;
  onAttachFrame: () => void;
  onDetachFrame: () => void;
  onRetake: () => void;
  onAnnotate: () => void;
  onSubmitNote: (body: string) => void;
  onStep: (direction: -1 | 1) => void;
  onShortcuts: () => void;
  pauseOnType: boolean;
  onPauseOnTypeChange: (value: boolean) => void;
  /** Called on every keystroke in the composer. */
  onComposerInput: () => void;
};

const SEARCH_ID = "comment-search";
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Scrolls only the list, never the page, and only when the note is not already in view. */
function reveal(list: HTMLElement, id: string) {
  const row = document.getElementById(`comment-${id}`);
  if (!row || !list.contains(row)) return;
  const top = row.offsetTop;
  if (top >= list.scrollTop && top + row.offsetHeight <= list.scrollTop + list.clientHeight) return;
  list.scrollTo({ top: Math.max(0, top - 12), behavior: reducedMotion() ? "auto" : "smooth" });
}

const inView = (list: HTMLElement, id: string) => {
  const row = document.getElementById(`comment-${id}`);
  if (!row) return true;
  return row.offsetTop + row.offsetHeight > list.scrollTop && row.offsetTop < list.scrollTop + list.clientHeight;
};

export function CommentsPanel({
  versionId,
  threads,
  filter,
  onFilterChange,
  highlightId,
  highlightPinned,
  me,
  actions,
  attachment,
  onAttachFrame,
  onDetachFrame,
  onRetake,
  onAnnotate,
  onSubmitNote,
  onStep,
  onShortcuts,
  pauseOnType,
  onPauseOnTypeChange,
  onComposerInput,
}: Props) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<ViewSort>("time");
  const [follow, setFollow] = useStoredFlag("follow-playback", true);
  const [unseen, setUnseen] = useState<string[]>([]);
  const list = useRef<HTMLDivElement>(null);
  const known = useRef<Set<string> | null>(null);
  const { peers, typingNow, stoppedTyping } = usePresence(versionId, me);

  const view = useMemo(
    () => selectView(threads, { filter, sort, query }, me, formatTimecode),
    [threads, filter, sort, query, me],
  );
  const tags = useMemo(() => tagCounts(threads).slice(0, 6), [threads]);
  const open = useMemo(() => threads.filter((t) => !t.comment.resolved).length, [threads]);
  const typing = typingLabel(peers);

  const panelActions = useMemo<CommentActions>(
    () => ({ ...actions, tag: (tag) => setQuery((current) => (current === `#${tag}` ? "" : `#${tag}`)) }),
    [actions],
  );

  // The note under the playhead stays in view while watching, and a clicked one always comes into view.
  useEffect(() => {
    if (!highlightId || !list.current) return;
    if (highlightPinned || follow) reveal(list.current, highlightId);
  }, [highlightId, highlightPinned, follow]);

  // Notes from other people that arrive out of sight are announced instead of silently growing the list.
  useEffect(() => {
    const ids = new Set(threads.map((t) => t.comment.id));
    const previous = known.current;
    known.current = ids;
    if (!previous || !list.current) return;
    const fresh = threads.filter((t) => !previous.has(t.comment.id) && t.comment.authorId !== me.id).map((t) => t.comment.id);
    const hidden = fresh.filter((id) => !inView(list.current!, id));
    if (hidden.length) setUnseen((current) => [...current, ...hidden]);
    setUnseen((current) => current.filter((id) => ids.has(id)));
  }, [threads, me.id]);

  function onScroll() {
    const el = list.current;
    if (!el) return;
    setUnseen((current) => (current.some((id) => inView(el, id)) ? current.filter((id) => !inView(el, id)) : current));
  }

  const filtering = filter !== "open" || query.trim() !== "";

  return (
    <aside aria-label="Comments" className="flex min-h-0 flex-col border-t lg:border-t-0 lg:border-l">
      <div className="flex shrink-0 flex-col gap-2.5 border-b p-3">
        <div className="flex items-center gap-1">
          <h2 className="mr-1.5 pl-1 text-[15px] font-semibold">Comments</h2>
          <span className="rounded-full bg-brand-subtle px-2 py-0.5 text-xs font-semibold tabular-nums text-brand-ink">{open} open</span>
          <div className="ml-auto flex items-center gap-0.5">
            {peers.length > 0 && (
              <ul aria-label="Also viewing" className="mr-2 flex -space-x-1.5">
                {peers.slice(0, 3).map((peer) => (
                  <li
                    key={peer.userId}
                    title={peer.typing ? `${peer.name} is typing` : peer.name}
                    className={cn(
                      "grid size-7 place-items-center rounded-full bg-violet-subtle text-[10px] font-semibold text-violet-ink ring-2 ring-background",
                      peer.typing && "ring-brand",
                    )}
                  >
                    {initials(peer.name)}
                  </li>
                ))}
                {peers.length > 3 && (
                  <li className="grid size-7 place-items-center rounded-full bg-subtle text-[10px] font-semibold ring-2 ring-background">
                    +{peers.length - 3}
                  </li>
                )}
              </ul>
            )}
            <Button variant="ghost" size="icon-sm" aria-label="Previous note" title="Previous note (K)" onClick={() => onStep(-1)}>
              <ArrowUp />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Next note" title="Next note (J)" onClick={() => onStep(1)}>
              <ArrowDown />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Follow playback"
              aria-pressed={follow}
              title={follow ? "Following playback: the list scrolls to the note on screen" : "Follow playback"}
              onClick={() => setFollow(!follow)}
              className={cn(follow && "bg-brand-subtle text-brand-ink")}
            >
              <LocateFixed />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" onClick={onShortcuts}>
              <Keyboard />
            </Button>
          </div>
        </div>

        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id={SEARCH_ID}
              type="search"
              aria-label="Search comments"
              placeholder="Search notes"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.stopPropagation();
                  if (query) setQuery("");
                  else event.currentTarget.blur();
                }
              }}
              className="h-9 pr-8 pl-9 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear comment search"
                onClick={() => setQuery("")}
                className="absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-hover"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <Select
            label="Filter comments"
            value={filter}
            onValueChange={(value) => isFilter(value) && onFilterChange(value)}
            options={FILTERS}
            className="h-9! w-32!"
          />
          <Button
            variant="outline"
            size="icon"
            aria-label="Sort comments"
            aria-pressed={sort === "newest"}
            title={sort === "newest" ? "Newest first. Click for timeline order." : "Timeline order. Click for newest first."}
            onClick={() => setSort(sort === "newest" ? "time" : "newest")}
            className={cn("shrink-0", sort === "newest" && "border-brand/60 text-brand-ink")}
          >
            <ArrowDownUp />
          </Button>
        </div>

        {tags.length > 0 && (
          <div role="group" aria-label="Tags" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tags.map(({ tag, count }) => (
              <button
                key={tag}
                type="button"
                aria-pressed={query === `#${tag}`}
                onClick={() => setQuery((current) => (current === `#${tag}` ? "" : `#${tag}`))}
                className="shrink-0 rounded-full border bg-subtle px-2.5 py-1 text-xs font-medium text-violet-ink transition-colors duration-150 hover:border-hover hover:text-hover aria-pressed:border-violet aria-pressed:bg-violet aria-pressed:text-white"
              >
                #{tag} <span className="tabular-nums opacity-70">{count}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative flex min-h-48 flex-1 flex-col">
        <div ref={list} onScroll={onScroll} className="relative min-h-0 flex-1 overflow-y-auto">
          {view.length === 0 ? (
            threads.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">No notes yet. Press C while watching to pin one to a frame.</p>
            ) : (
              <div className="flex flex-col items-start gap-2 p-4 text-sm text-muted-foreground">
                <p>{filtering ? "No notes match." : "No open notes."}</p>
                {filtering && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      onFilterChange("open");
                    }}
                  >
                    Clear filters
                  </Button>
                )}
              </div>
            )
          ) : (
            <ul>
              {view.map(({ comment, replies }) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  replies={replies}
                  meId={me.id}
                  active={comment.id === highlightId}
                  actions={panelActions}
                />
              ))}
            </ul>
          )}
        </div>
        {unseen.length > 0 && (
          <Button
            size="sm"
            className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full shadow-popover"
            onClick={() => {
              if (list.current) reveal(list.current, unseen[0]);
              setUnseen([]);
            }}
          >
            <ArrowDown data-icon="inline-start" />
            {unseen.length} new {unseen.length === 1 ? "note" : "notes"}
          </Button>
        )}
      </div>

      <Composer
        versionId={versionId}
        attachment={attachment}
        onAttach={onAttachFrame}
        onDetach={onDetachFrame}
        onRetake={onRetake}
        onAnnotate={onAnnotate}
        onSubmit={onSubmitNote}
        onInput={() => {
          typingNow();
          onComposerInput();
        }}
        onSent={() => {
          stoppedTyping();
          setQuery("");
        }}
        typing={typing}
        pauseOnType={pauseOnType}
        onPauseOnTypeChange={onPauseOnTypeChange}
      />
    </aside>
  );
}
