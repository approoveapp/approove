/** Regras de aprovação sem dependências de servidor: usadas na API e na tela do cliente. */

/** Só dá para aprovar uma publicação que já tem copy. */
export function hasCopyForApproval(copyText: string | null | undefined): boolean {
  return (copyText ?? "").trim().length > 0;
}
