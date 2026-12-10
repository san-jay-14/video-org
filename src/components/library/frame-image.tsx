import { Film } from "lucide-react";
import { cn } from "@/lib/utils";

/** Fixed 16:9 box so images never shift the layout. */
export function FrameImage({ src, alt = "", className }: { src?: string | null; alt?: string; className?: string }) {
  return (
    <div className={cn("relative aspect-video overflow-hidden bg-subtle", className)}>
      {src ? (
        // Signed Supabase URLs; next/image would add a pointless proxy hop.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" className="size-full object-cover" />
      ) : (
        <div className="grid size-full place-items-center text-muted-foreground">
          <Film className="size-6" aria-hidden />
        </div>
      )}
    </div>
  );
}
