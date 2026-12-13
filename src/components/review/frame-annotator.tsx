"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { Eraser, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";

type Tool = "pen" | "arrow" | "box";
type Point = [number, number];
type Stroke = { tool: Tool; color: string; points: Point[] };

const COLORS = [
  { name: "Orange", value: "#ff5722" },
  { name: "Yellow", value: "#ffeb3b" },
  { name: "White", value: "#f7f7f7" },
  { name: "Purple", value: "#673ab7" },
];

function draw(ctx: CanvasRenderingContext2D, stroke: Stroke, width: number) {
  const [first] = stroke.points;
  const last = stroke.points[stroke.points.length - 1];
  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // A soft dark edge keeps every colour readable on any frame.
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = width * 0.9;

  if (stroke.tool === "pen") {
    ctx.beginPath();
    ctx.moveTo(first[0], first[1]);
    for (const [x, y] of stroke.points.slice(1)) ctx.lineTo(x, y);
    if (stroke.points.length === 1) ctx.lineTo(first[0] + 0.01, first[1]);
    ctx.stroke();
  } else if (stroke.tool === "box") {
    ctx.strokeRect(first[0], first[1], last[0] - first[0], last[1] - first[1]);
  } else {
    const angle = Math.atan2(last[1] - first[1], last[0] - first[0]);
    const head = width * 4.5;
    ctx.beginPath();
    ctx.moveTo(first[0], first[1]);
    ctx.lineTo(last[0], last[1]);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(last[0], last[1]);
    ctx.lineTo(last[0] - head * Math.cos(angle - Math.PI / 7), last[1] - head * Math.sin(angle - Math.PI / 7));
    ctx.lineTo(last[0] - head * Math.cos(angle + Math.PI / 7), last[1] - head * Math.sin(angle + Math.PI / 7));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The captured frame. */
  frame: Blob | null;
  onSave: (marked: Blob) => void;
};

/** Draw on the frame before it is pinned to a note: pen, arrow and box in the palette colours. */
export function FrameAnnotator({ open, onOpenChange, frame, onSave }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(56rem,calc(100%-2rem))]!">
        <DialogHeader>
          <DialogTitle>Mark up the frame</DialogTitle>
          <DialogDescription>Draw on the picture to point at what the note is about.</DialogDescription>
        </DialogHeader>
        {open && frame && <Editor frame={frame} onCancel={() => onOpenChange(false)} onSave={onSave} />}
      </DialogContent>
    </Dialog>
  );
}

function Editor({ frame, onCancel, onSave }: { frame: Blob; onCancel: () => void; onSave: (marked: Blob) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<ImageBitmap | null>(null);
  const live = useRef<Stroke | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const strokesRef = useRef<Stroke[]>([]);
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState(COLORS[0].value);
  const [ready, setReady] = useState(false);

  const paint = useCallback(() => {
    const el = canvas.current;
    const bitmap = image.current;
    if (!el || !bitmap) return;
    const ctx = el.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0, el.width, el.height);
    const width = Math.max(3, el.width / 220);
    for (const stroke of strokesRef.current) draw(ctx, stroke, width);
    if (live.current) draw(ctx, live.current, width);
  }, []);

  useEffect(() => {
    let cancelled = false;
    createImageBitmap(frame).then((bitmap) => {
      if (cancelled) return bitmap.close();
      image.current = bitmap;
      const el = canvas.current!;
      el.width = bitmap.width;
      el.height = bitmap.height;
      setReady(true);
      paint();
    });
    return () => {
      cancelled = true;
      image.current?.close();
      image.current = null;
    };
  }, [frame, paint]);

  const commit = (next: Stroke[]) => {
    strokesRef.current = next;
    setStrokes(next);
    paint();
  };

  const point = (event: PointerEvent): Point => {
    const el = canvas.current!;
    const rect = el.getBoundingClientRect();
    return [((event.clientX - rect.left) / rect.width) * el.width, ((event.clientY - rect.top) / rect.height) * el.height];
  };

  function onPointerDown(event: PointerEvent) {
    event.currentTarget.setPointerCapture(event.pointerId);
    live.current = { tool, color, points: [point(event)] };
    paint();
  }
  function onPointerMove(event: PointerEvent) {
    const stroke = live.current;
    if (!stroke) return;
    stroke.points = stroke.tool === "pen" ? [...stroke.points, point(event)] : [stroke.points[0], point(event)];
    paint();
  }
  function onPointerUp() {
    const stroke = live.current;
    live.current = null;
    if (stroke) commit([...strokesRef.current, stroke]);
  }

  const undo = () => commit(strokesRef.current.slice(0, -1));

  function save() {
    canvas.current?.toBlob((blob) => blob && onSave(blob), "image/jpeg", 0.85);
  }

  return (
    <div
      className="flex flex-col gap-4"
      onKeyDown={(event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
          event.preventDefault();
          undo();
        }
      }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          aria-label="Drawing tool"
          value={tool}
          onValueChange={setTool}
          options={[
            { value: "pen", label: "Pen" },
            { value: "arrow", label: "Arrow" },
            { value: "box", label: "Box" },
          ]}
        />
        <div role="radiogroup" aria-label="Colour" className="flex items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={color === c.value}
              aria-label={c.name}
              onClick={() => setColor(c.value)}
              style={{ backgroundColor: c.value }}
              className={cn(
                "size-6 rounded-full border border-border-strong transition-transform duration-150 hover:scale-110",
                color === c.value && "ring-2 ring-foreground ring-offset-2 ring-offset-popover",
              )}
            />
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="sm" disabled={!strokes.length} onClick={undo}>
            <Undo2 data-icon="inline-start" />
            Undo
          </Button>
          <Button variant="ghost" size="sm" disabled={!strokes.length} onClick={() => commit([])}>
            <Eraser data-icon="inline-start" />
            Clear
          </Button>
        </div>
      </div>

      <div className="grid place-items-center overflow-hidden rounded-lg border bg-black">
        <canvas
          ref={canvas}
          aria-label="Frame to mark up"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={cn("max-h-[60vh] w-auto max-w-full cursor-crosshair touch-none", !ready && "h-64 w-full")}
        />
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button disabled={!ready} onClick={save}>
          Save markup
        </Button>
      </DialogFooter>
    </div>
  );
}
