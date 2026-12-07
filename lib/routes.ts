/** Endereços do painel usados em mais de uma tela. */

/** Publicação aberta na área de trabalho da agência. */
export function postHref(clientSlug: string, version: string, postId: string) {
  return `/c/${clientSlug}/${version}?post=${postId}`;
}

/** Nova publicação do cliente; `date` no formato AAAA-MM-DD já preenche o dia. */
export function newPostHref(clientSlug: string, version: string, date?: string | null) {
  return `/c/${clientSlug}/${version}?new=1${date ? `&date=${date}` : ""}`;
}

export function clientHref(clientSlug: string, tab?: "calendar" | "posts" | "reviewers" | "info") {
  return `/dashboard/clients/${clientSlug}${tab && tab !== "calendar" ? `?tab=${tab}` : ""}`;
}

/** Abre o cliente já com a importação com IA na tela. */
export function importHref(clientSlug: string) {
  return `/dashboard/clients/${clientSlug}?import=1`;
}
