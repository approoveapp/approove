/**
 * Situação de uma publicação, juntando a etapa interna e a resposta do cliente.
 * Sem dependências de interface: serve ao servidor e às telas.
 */
export type PostState = "copy" | "design" | "review" | "client" | "adjust" | "ok";

export const POST_STATES: PostState[] = ["copy", "design", "review", "client", "adjust", "ok"];

/** A resposta do cliente vale mais que a etapa interna. */
export function postState(post: { status?: string | null; productionStage?: string | null }): PostState {
  if (post.status === "approved") return "ok";
  if (post.status === "adjustments") return "adjust";
  switch (post.productionStage) {
    case "ready_for_client":
      return "client";
    case "internal_review":
      return "review";
    case "waiting_design":
      return "design";
    default:
      return "copy";
  }
}

/** Etapa interna seguinte, para o botão principal da publicação. */
export function nextProductionStage(stage: string | null | undefined) {
  switch (stage) {
    case "draft_copy":
      return "waiting_design";
    case "waiting_design":
      return "internal_review";
    case "internal_review":
      return "ready_for_client";
    default:
      return null;
  }
}
