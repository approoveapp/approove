import { ImageIcon, Film } from "lucide-react";
import { isVideoUrl } from "@/lib/media-utils";
import { cn } from "@/lib/utils";

/** Miniatura quadrada da arte de uma publicação; sem arte, mostra o espaço reservado. */
export function PostThumb({ url, size = 40, radius = 8, className }: { url?: string | null; size?: number; radius?: number; className?: string }) {
  const style = { width: size, height: size, borderRadius: radius };
  if (!url) {
    return (
      <span className={cn("a-thumb-empty", className)} style={style} aria-hidden="true">
        <ImageIcon size={Math.max(12, Math.round(size * 0.4))} strokeWidth={1.75} />
      </span>
    );
  }
  if (isVideoUrl(url)) {
    return (
      <span className={cn("a-thumb relative", className)} style={style}>
        <video src={url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
        <Film size={12} className="absolute bottom-0.5 left-0.5 text-white drop-shadow" aria-hidden="true" />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" loading="lazy" className={cn("a-thumb", className)} style={style} />;
}

/** URL da capa mais recente da primeira peça de uma publicação. */
export function postCoverUrl(post: { attachments?: Array<{ versions: Array<{ url: string }> }> | null }): string | null {
  const first = post.attachments?.[0];
  if (!first || first.versions.length === 0) return null;
  return first.versions[first.versions.length - 1].url || null;
}
