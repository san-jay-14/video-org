"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { peersFrom, type Peer, type PresenceMeta } from "@/lib/presence";
import { getBrowserClient } from "@/lib/supabase/browser";

const TYPING_HOLD_MS = 3000;

/** Who else has this version open, and whether they are typing. Nothing here touches the database. */
export function usePresence(versionId: string, me: { id: string; name: string }) {
  const supabase = getBrowserClient();
  const [peers, setPeers] = useState<Peer[]>([]);
  const channel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const joined = useRef(false);
  const typing = useRef(false);
  const stopTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const track = useCallback(
    (isTyping: boolean) => {
      typing.current = isTyping;
      if (!joined.current) return;
      const meta: PresenceMeta = { userId: me.id, name: me.name, typing: isTyping };
      void channel.current?.track(meta);
    },
    [me.id, me.name],
  );

  useEffect(() => {
    joined.current = false;
    const room = supabase.channel(`room:${versionId}`, { config: { presence: { key: crypto.randomUUID() } } });
    channel.current = room;
    room
      .on("presence", { event: "sync" }, () => setPeers(peersFrom(room.presenceState<PresenceMeta>(), me.id)))
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        joined.current = true;
        track(typing.current);
      });
    return () => {
      joined.current = false;
      clearTimeout(stopTimer.current);
      void supabase.removeChannel(room);
    };
  }, [supabase, versionId, me.id, track]);

  /** Call on every keystroke: it announces typing once and quietly stops announcing a few seconds after the last key. */
  const typingNow = useCallback(() => {
    if (!typing.current) track(true);
    clearTimeout(stopTimer.current);
    stopTimer.current = setTimeout(() => track(false), TYPING_HOLD_MS);
  }, [track]);

  const stoppedTyping = useCallback(() => {
    clearTimeout(stopTimer.current);
    if (typing.current) track(false);
  }, [track]);

  return { peers, typingNow, stoppedTyping };
}
