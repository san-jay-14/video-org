"use client";

import { splitMentions } from "@/lib/mentions";
import { formatTimecode } from "@/lib/timecode";
import { usePeople } from "./people";

// 0:07, 12:45 or 1:02:03, not part of a longer number.
const TOKEN = /(?<![\w:])(\d{1,2}:\d{2}(?::\d{2})?)(?![\w:])|(?<![\w#])#([a-z][\w-]{1,24})/gi;

const toSeconds = (timecode: string) => timecode.split(":").reduce((total, part) => total * 60 + Number(part), 0);

type Props = {
  body: string;
  /** Jumps the video; when given, times written in the note become links. */
  onSeek?: (seconds: number) => void;
  onTag?: (tag: string) => void;
};

/** A note's text with @mentions, #tags and times such as 0:07 picked out. */
export function CommentText({ body, onSeek, onTag }: Props) {
  const { all } = usePeople();
  return (
    <p className="mt-1 text-[13.5px] leading-relaxed break-words whitespace-pre-wrap">
      {splitMentions(body, all).map((piece, i) => {
        if (piece.mention) {
          return (
            <span key={i} className="rounded-md bg-violet-subtle px-1 py-px font-medium text-violet-ink" data-mention>
              {piece.text}
            </span>
          );
        }
        const parts: React.ReactNode[] = [];
        let last = 0;
        for (const match of piece.text.matchAll(TOKEN)) {
          if (match.index > last) parts.push(piece.text.slice(last, match.index));
          const [text, time, tag] = match;
          if (time) {
            parts.push(
              onSeek ? (
                <button
                  key={match.index}
                  type="button"
                  onClick={() => onSeek(toSeconds(time))}
                  aria-label={`Jump to ${formatTimecode(toSeconds(time))}`}
                  className="rounded-md bg-brand-subtle px-1 py-px font-semibold tabular-nums text-brand-ink transition-colors hover:bg-brand-hover hover:text-neutral-900"
                >
                  {text}
                </button>
              ) : (
                text
              ),
            );
          } else {
            parts.push(
              onTag ? (
                <button
                  key={match.index}
                  type="button"
                  onClick={() => onTag(tag.toLowerCase())}
                  className="font-medium text-violet-ink transition-colors hover:text-hover"
                >
                  {text}
                </button>
              ) : (
                text
              ),
            );
          }
          last = match.index + text.length;
        }
        if (last < piece.text.length) parts.push(piece.text.slice(last));
        return <span key={i}>{parts}</span>;
      })}
    </p>
  );
}
