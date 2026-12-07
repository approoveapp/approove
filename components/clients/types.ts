import { postState, type PostState } from "@/lib/post-state";

export interface ClientPost {
  id: string;
  scheduledAt: string;
  channel: string;
  title?: string | null;
  copyText: string;
  status: string;
  productionStage: string;
  assigneeId: string | null;
  assignee?: { id: string; name: string | null; email: string } | null;
  comments: Array<{ id: string; author: string; authorName?: string | null; text: string; createdAt: string }>;
  attachments?: Array<{ id: string; type: string; label: string | null; versions: Array<{ id: string; url: string; version: number }> }>;
}

export interface TeamMember {
  user: { id: string; name: string | null; email: string; image?: string | null };
}

/** Filtro das abas Calendário e Lista: a produção interna conta como um grupo só. */
export type StateFilter = "all" | "production" | "client" | "adjust" | "ok";

export const STATE_FILTERS: Array<{ value: Exclude<StateFilter, "all">; pt: string; en: string; color: string }> = [
  { value: "production", pt: "Em produção", en: "In production", color: "var(--purple)" },
  { value: "client", pt: "Com o cliente", en: "With the client", color: "var(--amber)" },
  { value: "adjust", pt: "Ajustes", en: "Changes", color: "var(--coral)" },
  { value: "ok", pt: "Aprovadas", en: "Approved", color: "var(--green)" },
];

export function filterOf(state: PostState): Exclude<StateFilter, "all"> {
  return state === "copy" || state === "design" || state === "review" ? "production" : state;
}

export function matchesFilter(post: { status?: string | null; productionStage?: string | null }, filter: StateFilter) {
  return filter === "all" || filterOf(postState(post)) === filter;
}

export const STAGE_OPTIONS = [
  { value: "draft_copy", state: "copy" },
  { value: "waiting_design", state: "design" },
  { value: "internal_review", state: "review" },
] as const satisfies ReadonlyArray<{ value: string; state: PostState }>;

export const READY_STAGE = "ready_for_client";
