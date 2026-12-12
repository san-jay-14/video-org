import { statusLabel, type AdStatus } from "@/lib/status";
import { cn } from "@/lib/utils";

const styles: Record<AdStatus, string> = {
  idea: "bg-status-idea-bg text-status-idea",
  in_progress: "bg-status-progress-bg text-status-progress",
  approved: "bg-status-approved-bg text-status-approved",
};

export function StatusBadge({ status, className }: { status: AdStatus; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", styles[status], className)}>
      {statusLabel(status)}
    </span>
  );
}
