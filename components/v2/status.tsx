import {
  CircleCheck,
  CircleDashed,
  Hourglass,
  MessageSquareWarning,
  Palette,
  PenLine,
  ScanEye,
  type LucideIcon,
} from "lucide-react";
import { localizedText, type AppLocale } from "@/lib/locale";
import { cn } from "@/lib/utils";

import { type PostState } from "@/lib/post-state";

export { POST_STATES, postState, type PostState } from "@/lib/post-state";

type Tone = "purple" | "amber" | "coral" | "green" | "mute";

const META: Record<PostState, { pt: string; en: string; shortPt: string; shortEn: string; icon: LucideIcon; tone: Tone }> = {
  copy: { pt: "Copy", en: "Copy", shortPt: "Copy", shortEn: "Copy", icon: PenLine, tone: "purple" },
  design: { pt: "Design", en: "Design", shortPt: "Design", shortEn: "Design", icon: Palette, tone: "purple" },
  review: { pt: "Revisão interna", en: "Internal review", shortPt: "Revisão", shortEn: "Review", icon: ScanEye, tone: "purple" },
  client: { pt: "Com o cliente", en: "With the client", shortPt: "Cliente", shortEn: "Client", icon: Hourglass, tone: "amber" },
  adjust: { pt: "Ajustes pedidos", en: "Changes requested", shortPt: "Ajustes", shortEn: "Changes", icon: MessageSquareWarning, tone: "coral" },
  ok: { pt: "Aprovada", en: "Approved", shortPt: "Aprovada", shortEn: "Approved", icon: CircleCheck, tone: "green" },
};

const TONE_CLASS: Record<Tone, string> = {
  purple: "a-c-purple",
  amber: "a-c-amber",
  coral: "a-c-coral",
  green: "a-c-green",
  mute: "a-c-mute",
};

const TONE_COLOR: Record<Tone, string> = {
  purple: "var(--purple)",
  amber: "var(--amber)",
  coral: "var(--coral)",
  green: "var(--green)",
  mute: "var(--faint)",
};

export function postStateLabel(state: PostState, locale: AppLocale, short = false) {
  const meta = META[state];
  return short ? localizedText(locale, meta.shortPt, meta.shortEn) : localizedText(locale, meta.pt, meta.en);
}

export function postStateIcon(state: PostState): LucideIcon {
  return META[state].icon;
}

export function postStateToneClass(state: PostState) {
  return TONE_CLASS[META[state].tone];
}

/** Cor cheia do estado, para pontos e barras. */
export function postStateColor(state: PostState) {
  return TONE_COLOR[META[state].tone];
}

export function StatusChip({
  state,
  locale,
  label,
  short = false,
  className,
}: {
  state: PostState;
  locale: AppLocale;
  label?: string;
  short?: boolean;
  className?: string;
}) {
  const Icon = META[state].icon;
  return (
    <span className={cn("a-chip", TONE_CLASS[META[state].tone], className)} data-state={state}>
      <Icon size={13} strokeWidth={2} aria-hidden="true" />
      {label ?? postStateLabel(state, locale, short)}
    </span>
  );
}

/** Só o ícone, para listas apertadas. O nome do estado fica no título. */
export function StatusIcon({ state, locale, size = 22, className }: { state: PostState; locale: AppLocale; size?: number; className?: string }) {
  const Icon = META[state].icon;
  const label = postStateLabel(state, locale);
  return (
    <span
      className={cn("a-sico", TONE_CLASS[META[state].tone], className)}
      style={{ ["--s" as string]: `${size}px` }}
      title={label}
      role="img"
      aria-label={label}
    >
      <Icon size={Math.round(size * 0.58)} strokeWidth={2.1} aria-hidden="true" />
    </span>
  );
}

export function StatusDot({ state, className }: { state: PostState; className?: string }) {
  return <i className={cn("a-dot", className)} style={{ background: postStateColor(state) }} aria-hidden="true" />;
}

export const EmptyStateIcon = CircleDashed;
