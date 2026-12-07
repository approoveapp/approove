import type { ReactNode } from "react";
import { Globe } from "lucide-react";
import { cn } from "@/lib/utils";

type ChannelKey = "ig" | "fb" | "li" | "tt" | "x" | "yt" | "other";

/** Glifos próprios: a lucide 1.x não traz marcas. */
const GLYPHS: Record<Exclude<ChannelKey, "other">, ReactNode> = {
  ig: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="3.8" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="17" cy="7" r="1.25" fill="currentColor" />
    </>
  ),
  fb: <path fill="currentColor" d="M13.6 21v-8h2.7l.5-3.3h-3.2V7.6c0-.95.3-1.6 1.7-1.6h1.6V3.1C16.6 3.06 15.7 3 14.6 3c-2.4 0-4 1.45-4 4.1v2.6H8V13h2.6v8z" />,
  li: <path fill="currentColor" d="M4.2 9.2h3.3V20H4.2zM5.85 3.6a1.95 1.95 0 1 1 0 3.9 1.95 1.95 0 0 1 0-3.9zM9.9 9.2h3.15v1.5h.05c.45-.85 1.55-1.75 3.2-1.75 3.4 0 4 2.2 4 5.1V20H17v-5.2c0-1.25 0-2.85-1.75-2.85S13.2 13.3 13.2 14.7V20H9.9z" />,
  tt: <path fill="currentColor" d="M14.2 3h2.7c.2 1.9 1.3 3.3 3.3 3.5v2.8c-1.2 0-2.3-.35-3.3-1v6.1c0 3.2-2.3 5.6-5.4 5.6a5.3 5.3 0 0 1-5.3-5.3c0-3.3 2.9-5.8 6.2-5.2v2.9c-1.6-.5-3.3.6-3.3 2.3 0 1.4 1.1 2.4 2.4 2.4 1.5 0 2.7-1.1 2.7-2.9z" />,
  x: <path fill="currentColor" d="M4 4h4.3l4 5.5L17 4h2.6l-6.1 7.1L20.4 20h-4.3l-4.4-6-5.1 6H4l6.5-7.6z" />,
  yt: (
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" fill="currentColor" />
      <path d="M10.2 9.2v5.6l4.8-2.8z" fill="#fff" />
    </>
  ),
};

export function channelKey(channel: string | null | undefined): ChannelKey {
  const value = (channel ?? "").toLowerCase();
  if (value.includes("insta")) return "ig";
  if (value.includes("face")) return "fb";
  if (value.includes("linked")) return "li";
  if (value.includes("tiktok") || value.includes("tik tok")) return "tt";
  if (value.includes("twitter") || value === "x" || value.includes("/x")) return "x";
  if (value.includes("youtube")) return "yt";
  return "other";
}

const KEY_CLASS: Record<ChannelKey, string> = {
  ig: "a-ch-ig",
  fb: "a-ch-fb",
  li: "a-ch-li",
  tt: "a-ch-tt",
  x: "a-ch-x",
  yt: "a-ch-yt",
  other: "a-ch-other",
};

/** Selo do canal. Com `withName`, o nome vem ao lado e nunca quebra linha. */
export function ChannelGlyph({
  channel,
  size = 18,
  withName = false,
  className,
}: {
  channel: string;
  size?: number;
  withName?: boolean;
  className?: string;
}) {
  const key = channelKey(channel);
  const inner = Math.round(size * 0.66);
  const glyph = (
    <span
      className={cn("a-ch", KEY_CLASS[key], !withName && className)}
      style={{ ["--s" as string]: `${size}px` }}
      title={withName ? undefined : channel}
      role={withName ? undefined : "img"}
      aria-label={withName ? undefined : channel}
    >
      {key === "other" ? (
        <Globe size={inner} strokeWidth={2} aria-hidden="true" />
      ) : (
        <svg viewBox="0 0 24 24" width={inner} height={inner} aria-hidden="true">
          {GLYPHS[key]}
        </svg>
      )}
    </span>
  );
  if (!withName) return glyph;
  return (
    <span className={cn("a-ch-wrap", className)}>
      {glyph}
      <span>{channel}</span>
    </span>
  );
}

/** Canais que o painel oferece ao criar uma publicação. */
export const CHANNEL_OPTIONS = ["Instagram", "Facebook", "LinkedIn", "TikTok", "Twitter/X", "YouTube"] as const;
