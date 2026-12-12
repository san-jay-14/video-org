"use client";

import { splitMentions } from "@/lib/mentions";
import { usePeople } from "./people";

/** A note's text with @mentions of teammates picked out. */
export function CommentText({ body }: { body: string }) {
  const { all } = usePeople();
  return (
    <p className="mt-1 text-sm break-words whitespace-pre-wrap">
      {splitMentions(body, all).map((piece, i) =>
        piece.mention ? (
          <span key={i} className="rounded-sm bg-brand-subtle px-0.5 font-medium text-brand-ink" data-mention>
            {piece.text}
          </span>
        ) : (
          piece.text
        ),
      )}
    </p>
  );
}
