import { CLIENT_VISIBLE_PRODUCTION_STAGE } from "@/lib/client-content-boundary";

interface ReleaseCandidate {
  id: string;
  productionStage?: string | null;
  copyText?: string | null;
}

export interface ClientReleaseSummary {
  /** Ainda não liberadas e com copy: o que a liberação em lote envia ao cliente. */
  releasableIds: string[];
  /** Ainda não liberadas e sem copy: ficam de fora para o cliente não ver um post vazio. */
  withoutCopy: number;
  /** Total ainda não liberado para o cliente. */
  hidden: number;
}

/** O link do cliente só mostra posts em "Pronto para cliente". */
export function summarizeClientRelease(posts: ReleaseCandidate[]): ClientReleaseSummary {
  const hiddenPosts = posts.filter(
    (post) => (post.productionStage || "draft_copy") !== CLIENT_VISIBLE_PRODUCTION_STAGE
  );
  const releasableIds = hiddenPosts
    .filter((post) => (post.copyText ?? "").trim().length > 0)
    .map((post) => post.id);

  return {
    releasableIds,
    withoutCopy: hiddenPosts.length - releasableIds.length,
    hidden: hiddenPosts.length,
  };
}
