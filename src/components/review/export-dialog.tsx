"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Comment } from "@/lib/comments-reducer";
import { exportClaudePrompt, exportPlainText, exportThreads, type ExportInput } from "@/lib/export";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  details: Omit<ExportInput, "comments" | "includeResolved" | "now">;
  comments: Comment[];
};

export function ExportDialog({ open, onOpenChange, details, comments }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>Export notes</DialogTitle>
          <DialogDescription className="sr-only">Copy or download the notes for this version.</DialogDescription>
        </DialogHeader>
        {open && <ExportBody details={details} comments={comments} />}
      </DialogContent>
    </Dialog>
  );
}

function ExportBody({ details, comments }: Pick<Props, "details" | "comments">) {
  const [format, setFormat] = useState<"claude" | "plain">("claude");
  const [includeResolved, setIncludeResolved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [now] = useState(() => new Date());

  const input = useMemo(() => ({ ...details, comments, includeResolved, now }), [details, comments, includeResolved, now]);
  const hasNotes = exportThreads(input).length > 0;
  const text = useMemo(
    () => (!hasNotes ? "" : format === "claude" ? exportClaudePrompt(input) : exportPlainText(input)),
    [hasNotes, format, input],
  );

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${details.title.replace(/[^\w.-]+/g, "-")}-v${details.version}-notes.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-4">
      <Tabs value={format} onValueChange={(value) => setFormat(value as "claude" | "plain")}>
        <TabsList className="w-full">
          <TabsTrigger value="claude" aria-controls={undefined}>
            Claude prompt
          </TabsTrigger>
          <TabsTrigger value="plain" aria-controls={undefined}>
            Plain text
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {hasNotes ? (
        <textarea
          readOnly
          aria-label="Export preview"
          value={text}
          className="h-72 w-full resize-none rounded-md border bg-subtle p-3 font-mono text-[12.5px] leading-relaxed"
        />
      ) : (
        <p className="grid h-72 place-items-center rounded-md border bg-subtle text-sm text-muted-foreground">
          No notes to export.
        </p>
      )}

      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={includeResolved} onCheckedChange={(checked) => setIncludeResolved(checked === true)} />
        Include resolved
      </label>

      <DialogFooter>
        <Button variant="outline" disabled={!hasNotes} onClick={download}>
          <Download data-icon="inline-start" />
          Download .txt
        </Button>
        <Button disabled={!hasNotes} onClick={copy}>
          {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </DialogFooter>
    </div>
  );
}
