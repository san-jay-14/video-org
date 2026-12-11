import { Film } from "lucide-react";
import { cn } from "@/lib/utils";

/** A box of a fixed shape (16:9 unless told otherwise) so images never shift the layout. */
export function FrameImage({
  src,
  alt = "",
  aspect = "16 / 9",
  className,
}: {
  src?: string | null;
  alt?: string;
  aspect?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-subtle", className)} style={{ aspectRatio: aspect }}>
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
