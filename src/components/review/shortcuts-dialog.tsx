"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const GROUPS: { title: string; items: { keys: string[]; does: string }[] }[] = [
  {
    title: "Playback",
    items: [
      { keys: ["Space"], does: "Play or pause" },
      { keys: ["←", "→"], does: "Back or forward 1 second" },
      { keys: ["Shift", "← →"], does: "Back or forward 5 seconds" },
      { keys: ["M"], does: "Mute or unmute" },
      { keys: ["F"], does: "Full screen" },
    ],
  },
  {
    title: "Notes",
    items: [
      { keys: ["C"], does: "Pin a note to this frame" },
      { keys: ["J"], does: "Next note on the timeline" },
      { keys: ["K"], does: "Previous note on the timeline" },
      { keys: ["/"], does: "Search the notes" },
      { keys: ["Enter"], does: "Send the note" },
      { keys: ["Shift", "Enter"], does: "New line" },
      { keys: ["Esc"], does: "Drop the frame, or leave the field" },
      { keys: ["?"], does: "Show this list" },
    ],
  },
];

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(34rem,calc(100%-2rem))]!">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>They work anywhere on the page except while you are typing.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-5 sm:grid-cols-2">
          {GROUPS.map((group) => (
            <section key={group.title}>
              <h3 className="mb-2 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">{group.title}</h3>
              <ul className="flex flex-col gap-2">
                {group.items.map((item) => (
                  <li key={item.does} className="flex items-center justify-between gap-3">
                    <span>{item.does}</span>
                    <span className="flex shrink-0 gap-1">
                      {item.keys.map((key) => (
                        <kbd
                          key={key}
                          className="min-w-6 rounded-md border border-b-2 bg-subtle px-1.5 py-0.5 text-center font-sans text-xs font-medium"
                        >
                          {key}
                        </kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
