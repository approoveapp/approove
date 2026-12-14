/** Regras de aprovação sem dependências de servidor: usadas na API e na tela do cliente. */

/** Só dá para aprovar uma publicação que já tem copy. */
export function hasCopyForApproval(copyText: string | null | undefined): boolean {
  return (copyText ?? "").trim().length > 0;
}

interface ArtVersionLike {
  url?: string | null;
  slides?: Array<{ url?: string | null }> | null;
}

interface ArtAttachmentLike {
  versions?: ArtVersionLike[] | null;
}

function versionHasMedia(version: ArtVersionLike | undefined): boolean {
  if (!version) return false;
  if (version.slides && version.slides.length > 0) {
    return version.slides.some((slide) => (slide.url ?? "").trim().length > 0);
  }
  return (version.url ?? "").trim().length > 0;
}

/** Só dá para aprovar uma publicação com arte: ao menos uma peça cuja versão atual tem mídia. */
export function hasArtForApproval(attachments: ArtAttachmentLike[] | null | undefined): boolean {
  return (attachments ?? []).some((attachment) => {
    const versions = attachment.versions ?? [];
    return versionHasMedia(versions[versions.length - 1]);
  });
}

export type ApprovalBlocker = "copy" | "art";

/** O que ainda falta para a publicação poder ser aprovada, ou null se está pronta. */
export function approvalBlocker(post: {
  copyText: string | null | undefined;
  attachments?: ArtAttachmentLike[] | null;
}): ApprovalBlocker | null {
  if (!hasCopyForApproval(post.copyText)) return "copy";
  if (!hasArtForApproval(post.attachments)) return "art";
  return null;
}

/** Pronta para o cliente decidir: tem copy e arte. */
export function isReadyForApproval(post: {
  copyText: string | null | undefined;
  attachments?: ArtAttachmentLike[] | null;
}): boolean {
  return approvalBlocker(post) === null;
}
