"use client";

import { useId, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { Textarea } from "@/components/ui/textarea";
import { filterPeople, findMentionQuery, insertMention } from "@/lib/mentions";
import { cn } from "@/lib/utils";
import { usePeople } from "./people";

type Props = Omit<ComponentProps<typeof Textarea>, "value" | "onChange"> & {
  value: string;
  onValueChange: (value: string) => void;
  /** Where the suggestion list opens. Inside the scrolling comment list it opens below so it isn't clipped. */
  placement?: "above" | "below";
};

/** A textarea that suggests teammates after an @, like a chat app. */
export function MentionTextarea({ value, onValueChange, onKeyDown, placement = "above", className, ...props }: Props) {
  const { others } = usePeople();
  const listId = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const pendingCaret = useRef<number | null>(null);
  const [caret, setCaret] = useState(0);
  const [active, setActive] = useState(0);
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);

  const query = findMentionQuery(value, caret);
  const options = query ? filterPeople(others, query.query) : [];
  const open = !!query && options.length > 0 && dismissedAt !== query.start;
  const index = Math.min(active, Math.max(0, options.length - 1));

  useLayoutEffect(() => {
    if (pendingCaret.current === null || !ref.current) return;
    ref.current.setSelectionRange(pendingCaret.current, pendingCaret.current);
    pendingCaret.current = null;
  }, [value]);

  function choose(name: string) {
    if (!query) return;
    const next = insertMention(value, query, caret, name);
    pendingCaret.current = next.caret;
    setCaret(next.caret);
    setActive(0);
    onValueChange(next.text);
  }

  return (
    <div className="relative">
      <Textarea
        {...props}
        ref={ref}
        value={value}
        className={className}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${index}` : undefined}
        onChange={(event) => {
          setCaret(event.target.selectionStart);
          setActive(0);
          onValueChange(event.target.value);
        }}
        onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
        onKeyDown={(event) => {
          if (open) {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index + (event.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
              return;
            }
            if (event.key === "Enter" || event.key === "Tab") {
              event.preventDefault();
              choose(options[index]);
              return;
            }
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              setDismissedAt(query!.start);
              return;
            }
          }
          onKeyDown?.(event);
        }}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Mention a teammate"
          className={cn(
            "absolute left-0 z-20 max-h-48 w-56 overflow-y-auto glass-panel rounded-xl p-1.5 text-sm text-popover-foreground",
            placement === "above" ? "bottom-full mb-1" : "top-full mt-1",
          )}
        >
          {options.map((name, i) => (
            <li
              key={name}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === index}
              // mousedown, not click, so the textarea keeps focus and its caret.
              onMouseDown={(event) => {
                event.preventDefault();
                choose(name);
              }}
              className={cn("cursor-pointer rounded-md px-2.5 py-1.5 transition-colors", i === index && "bg-violet-subtle text-violet-ink")}
            >
              @{name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
