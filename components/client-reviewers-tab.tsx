"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BadgeCheck,
  Check,
  ChevronDown,
  Copy,
  Ellipsis,
  Eye,
  Link2,
  Link2Off,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquareText,
  RefreshCw,
  Send,
  Trash2,
  UserPlus,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ClientAvatar, UserAvatar } from "@/components/v2/avatars";
import { useTr } from "@/components/v2/use-tr";
import { timeAgo } from "@/lib/format-dates";
import { cn } from "@/lib/utils";
import styles from "@/components/clients/clients.module.css";

interface OrgClient {
  id: string;
  name: string;
  slug: string;
}

interface ReviewerInvite {
  id: string;
  role: string;
  status: string;
  expiresAt: string | null;
  lastAccessAt: string | null;
  createdAt: string;
  calendarVersion: string;
  calendarVersionId: string;
  token: string | null;
}

interface Reviewer {
  id: string;
  name: string;
  email: string;
  clients: OrgClient[];
  invites: ReviewerInvite[];
}

type Role = "approver" | "reviewer" | "viewer";

const ROLES: Array<{ value: Role; icon: LucideIcon; pt: string; en: string; aboutPt: string; aboutEn: string }> = [
  { value: "approver", icon: BadgeCheck, pt: "Aprovador", en: "Approver", aboutPt: "Comenta, marca ajustes na arte e aprova.", aboutEn: "Comments, pins changes on the creative and approves." },
  { value: "reviewer", icon: MessageSquareText, pt: "Revisor", en: "Reviewer", aboutPt: "Comenta e marca ajustes. Não aprova.", aboutEn: "Comments and pins changes. Can't approve." },
  { value: "viewer", icon: Eye, pt: "Leitor", en: "Viewer", aboutPt: "Só acompanha o calendário.", aboutEn: "Follows the calendar, nothing else." },
];

const roleOf = (value: string) => ROLES.find((role) => role.value === value) ?? ROLES[0];

interface ClientReviewersTabProps {
  clientSlug: string;
  clientId: string;
  clientName: string;
  calendarVersionId?: string;
  calendarVersionLabel?: string;
  /** Link de aprovação da agência; só quem gerencia o workspace recebe. */
  shareUrl?: string | null;
  /** Avisa a página quando a lista muda, para o contador da aba. */
  onCountChange?: (count: number) => void;
}

const emptyForm = (clientId: string) => ({ name: "", email: "", role: "approver" as Role, clientIds: [clientId] });

export function ClientReviewersTab({
  clientSlug,
  clientId,
  clientName,
  calendarVersionId,
  calendarVersionLabel,
  shareUrl,
  onCountChange,
}: ClientReviewersTabProps) {
  const { tr, locale } = useTr();
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);
  const [orgClients, setOrgClients] = useState<OrgClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ email: string; sent: boolean; token: string | null } | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [form, setForm] = useState(() => emptyForm(clientId));

  const fetchReviewers = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch(`/api/clients/${clientSlug}/reviewers`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(typeof data.error === "string" ? data.error : tr("Erro ao carregar revisores", "Unable to load reviewers"));
      }
      setReviewers(data.reviewers);
      setOrgClients(data.orgClients);
      setCanManage(data.canManage === true);
      onCountChange?.(data.reviewers.length);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : tr("Erro ao carregar revisores", "Unable to load reviewers"));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientSlug, tr]);

  useEffect(() => {
    fetchReviewers();
  }, [fetchReviewers]);

  const personalUrl = (token: string) => `${window.location.origin}/c/${clientSlug}/${calendarVersionLabel ?? "v1"}?t=${token}`;

  const copy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied((current) => (current === key ? null : current)), 2000);
  };

  const openInvite = (prefill?: { name: string; email: string }) => {
    setForm({ ...emptyForm(clientId), ...prefill });
    setFormError(null);
    setDialogOpen(true);
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || form.clientIds.length === 0) return;
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch(`/api/clients/${clientSlug}/reviewers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, calendarVersionId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : tr("Erro ao convidar", "Unable to send invite"));
      setFeedback({ email: form.email.trim(), sent: Boolean(data.emailSent), token: typeof data.token === "string" ? data.token : null });
      setDialogOpen(false);
      await fetchReviewers();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : tr("Erro ao convidar revisor", "Unable to invite reviewer"));
    } finally {
      setSaving(false);
    }
  };

  const patchInvite = async (inviteId: string, body: { status?: string; role?: string }) => {
    try {
      const res = await fetch(`/api/invites/${inviteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(typeof data.error === "string" ? data.error : tr("Não foi possível salvar", "Unable to save"));
      }
      await fetchReviewers();
    } catch (error) {
      alert(error instanceof Error ? error.message : tr("Não foi possível salvar", "Unable to save"));
    }
  };

  const handleRevoke = (inviteId: string) => {
    if (!confirm(tr("Revogar este link? Ele para de funcionar na hora.", "Revoke this link? It stops working right away."))) return;
    return patchInvite(inviteId, { status: "revoked" });
  };

  const handleDeleteReviewer = async (reviewer: Reviewer) => {
    if (!confirm(tr(`Remover ${reviewer.name}? Os links dessa pessoa param de funcionar.`, `Remove ${reviewer.name}? Their links stop working.`))) return;
    try {
      const res = await fetch(`/api/reviewers/${reviewer.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(tr("Erro ao remover", "Unable to remove"));
      await fetchReviewers();
    } catch (error) {
      alert(error instanceof Error ? error.message : tr("Erro ao remover", "Unable to remove"));
    }
  };

  const toggleClient = (id: string) => {
    if (id === clientId) return;
    setForm((previous) => ({
      ...previous,
      clientIds: previous.clientIds.includes(id) ? previous.clientIds.filter((item) => item !== id) : [...previous.clientIds, id],
    }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--muted-ink)]" />
      </div>
    );
  }

  if (loadError) {
    return (
      <section className="a-card a-empty">
        <b>{loadError}</b>
        <Button
          variant="outline"
          className="mt-2"
          onClick={() => {
            setLoading(true);
            fetchReviewers();
          }}
        >
          <RefreshCw />
          {tr("Tentar novamente", "Try again")}
        </Button>
      </section>
    );
  }

  const shareMessage = shareUrl
    ? tr(`O conteúdo de ${clientName} está pronto para a sua revisão: ${shareUrl}`, `The ${clientName} content is ready for your review: ${shareUrl}`)
    : "";

  return (
    <div className="a-col gap-4">
      {feedback && (
        <div className={cn("a-banner items-center", feedback.sent ? "ok" : "warn")} role="status">
          {feedback.sent ? <Mail size={16} className="shrink-0" /> : <Link2 size={16} className="shrink-0" />}
          <b className="a-grow a-trunc">
            {feedback.sent
              ? tr(`Convite enviado para ${feedback.email}`, `Invite sent to ${feedback.email}`)
              : tr(`Convite criado para ${feedback.email}. O e-mail não saiu: envie o link.`, `Invite created for ${feedback.email}. The email didn't go out: send the link.`)}
          </b>
          {!feedback.sent && feedback.token && (
            <Button size="sm" variant="outline" onClick={() => copy("feedback", personalUrl(feedback.token!))}>
              {copied === "feedback" ? <Check /> : <Copy />}
              {copied === "feedback" ? tr("Copiado", "Copied") : tr("Copiar link", "Copy link")}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setFeedback(null)}>
            {tr("Fechar", "Close")}
          </Button>
        </div>
      )}

      <div className={styles.rcols}>
        <section className={cn("a-card", styles.card)}>
          <div className="a-card-head">
            <h2 className="a-h2 a-trunc">
              {tr("Quem revisa", "Who reviews")}
              <span className="max-md:hidden"> {tr(`por ${clientName}`, `for ${clientName}`)}</span>
            </h2>
            <span className="a-count">{reviewers.length}</span>
            <span className="a-grow" />
            {canManage && reviewers.length > 0 && (
              <Button size="sm" onClick={() => openInvite()}>
                <UserPlus />
                {tr("Convidar revisor", "Invite reviewer")}
              </Button>
            )}
          </div>

          {reviewers.length === 0 ? (
            <div className="a-empty border-t border-[var(--line-2)]">
              <span className="a-empty-ic">
                <UsersRound size={22} />
              </span>
              <b>{tr("Ninguém convidado ainda", "No one invited yet")}</b>
              {canManage && (
                <Button className="mt-2" onClick={() => openInvite()}>
                  <UserPlus />
                  {tr("Convidar revisor", "Invite reviewer")}
                </Button>
              )}
            </div>
          ) : (
            reviewers.map((reviewer) => {
              const invite = reviewer.invites.find((item) => item.status !== "revoked") ?? reviewer.invites[0];
              const active = invite && invite.status !== "revoked";
              const role = invite ? roleOf(invite.role) : null;
              const RoleIcon = role?.icon ?? Eye;
              const opened = reviewer.invites.find((item) => item.lastAccessAt)?.lastAccessAt ?? null;
              const others = reviewer.clients.filter((client) => client.id !== clientId);
              return (
                <div key={reviewer.id} className={cn("a-list-row", styles.revRow)}>
                  {opened ? (
                    <UserAvatar name={reviewer.name} seed={reviewer.email} size={32} />
                  ) : (
                    <span className={styles.pend}>
                      <Mail size={14} />
                    </span>
                  )}
                  <div className="a-grow">
                    <div className="a-t1 a-trunc">{reviewer.name}</div>
                    <div className="a-t2">
                      <span className="a-trunc">{reviewer.email}</span>
                      <span className="sep" />
                      <span>
                        {!active
                          ? tr("link revogado", "link revoked")
                          : opened
                            ? tr(`abriu ${timeAgo(opened, locale)}`, `opened ${timeAgo(opened, locale)}`)
                            : tr("ainda não abriu", "hasn't opened yet")}
                      </span>
                      {others.length > 0 && (
                        <>
                          <span className="sep max-md:hidden" />
                          <span className="a-trunc max-md:hidden" title={others.map((client) => client.name).join(", ")}>
                            {others.length === 1 ? tr(`também ${others[0].name}`, `also ${others[0].name}`) : tr(`+${others.length} clientes`, `+${others.length} clients`)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className={cn("a-row gap-2", styles.revActions)}>
                    {role && active && (
                      canManage ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button type="button" className="a-filter" style={{ height: 28 }} aria-label={tr("Mudar papel", "Change role")}>
                              <RoleIcon size={14} />
                              {tr(role.pt, role.en)}
                              <ChevronDown size={13} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            {ROLES.map((option) => (
                              <DropdownMenuItem key={option.value} onSelect={() => option.value !== invite.role && patchInvite(invite.id, { role: option.value })}>
                                <option.icon />
                                {tr(option.pt, option.en)}
                                {option.value === invite.role && <Check className="ml-auto" />}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : (
                        <span className="a-chip a-c-line">
                          <RoleIcon size={13} />
                          {tr(role.pt, role.en)}
                        </span>
                      )
                    )}
                    {canManage && active && invite.token && (
                      <Button size="sm" variant="outline" onClick={() => copy(invite.id, personalUrl(invite.token!))}>
                        {copied === invite.id ? <Check /> : <Link2 />}
                        {copied === invite.id ? tr("Copiado", "Copied") : tr("Link pessoal", "Personal link")}
                      </Button>
                    )}
                    {canManage && !active && (
                      <Button size="sm" variant="outline" onClick={() => openInvite({ name: reviewer.name, email: reviewer.email })}>
                        <RefreshCw />
                        {tr("Novo link", "New link")}
                      </Button>
                    )}
                    {canManage && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button type="button" className="a-icon-btn" aria-label={tr(`Ações de ${reviewer.name}`, `Actions for ${reviewer.name}`)}>
                            <Ellipsis size={16} />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          <DropdownMenuItem onSelect={() => openInvite({ name: reviewer.name, email: reviewer.email })}>
                            <Send />
                            {tr("Enviar novo convite", "Send a new invite")}
                          </DropdownMenuItem>
                          {active && (
                            <DropdownMenuItem onSelect={() => handleRevoke(invite.id)}>
                              <Link2Off />
                              {tr("Revogar link", "Revoke link")}
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="a-menu-item danger" onSelect={() => handleDeleteReviewer(reviewer)}>
                            <Trash2 />
                            {tr("Remover revisor", "Remove reviewer")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>

        <div className={styles.side}>
          {shareUrl && (
            <section className={cn("a-card", styles.linkCard)}>
              <h2 className="a-h2">{tr("Link de aprovação", "Approval link")}</h2>
              <button type="button" className="a-input cursor-pointer text-left !text-[13px]" style={{ height: 38 }} onClick={() => copy("share", shareUrl)}>
                <Link2 size={15} className="shrink-0 text-[var(--muted-ink)]" />
                <span className="a-trunc a-grow">{shareUrl.replace(/^https?:\/\//, "").replace(/\?.*$/, "")}</span>
                {copied === "share" ? <Check size={15} className="shrink-0 text-[var(--green)]" /> : <Copy size={15} className="shrink-0 text-[var(--muted-ink)]" />}
                <span className="sr-only">{tr("Copiar link", "Copy link")}</span>
              </button>
              <div className="a-row gap-2">
                <Button asChild size="sm" variant="outline" className={cn("min-w-0 flex-1", styles.wa)}>
                  <a href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`} target="_blank" rel="noopener noreferrer">
                    <MessageCircle />
                    WhatsApp
                  </a>
                </Button>
                <Button asChild size="sm" variant="outline" className="min-w-0 flex-1">
                  <a href={`mailto:?subject=${encodeURIComponent(tr(`Conteúdo de ${clientName} para revisão`, `${clientName} content for review`))}&body=${encodeURIComponent(shareMessage)}`}>
                    <Mail />
                    {tr("E-mail", "Email")}
                  </a>
                </Button>
              </div>
            </section>
          )}
          <section className={cn("a-card", styles.card)}>
            <div className="a-card-head">
              <h2 className="a-h2">{tr("Papéis", "Roles")}</h2>
            </div>
            {ROLES.map((role) => (
              <div key={role.value} className={styles.role}>
                <span className={styles.roleIc}>
                  <role.icon size={15} />
                </span>
                <div>
                  <div className="a-t1 !text-[13.5px]">{tr(role.pt, role.en)}</div>
                  <p>{tr(role.aboutPt, role.aboutEn)}</p>
                </div>
              </div>
            ))}
          </section>
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={(open) => !saving && setDialogOpen(open)}>
        <DialogContent className="w-[520px] gap-0 overflow-hidden p-0" aria-describedby={undefined}>
          <form onSubmit={handleCreate}>
            <div className="px-6 pb-1 pt-5">
              <DialogTitle>{tr("Convidar revisor", "Invite reviewer")}</DialogTitle>
              <p className="a-help mt-1 a-trunc">{tr(`para ${clientName}`, `for ${clientName}`)}</p>
            </div>
            <div className="a-col max-h-[64vh] gap-4 overflow-y-auto px-6 py-4">
              {formError && (
                <div className="a-banner" role="alert">
                  <b>{formError}</b>
                </div>
              )}
              <div className={styles.two}>
                <label className="a-field">
                  <span className="a-label">{tr("Nome", "Name")}</span>
                  <input className="a-input" value={form.name} onChange={(event) => setForm((previous) => ({ ...previous, name: event.target.value }))} maxLength={120} required autoFocus />
                </label>
                <label className="a-field">
                  <span className="a-label">{tr("E-mail", "Email")}</span>
                  <input className="a-input" type="email" value={form.email} onChange={(event) => setForm((previous) => ({ ...previous, email: event.target.value }))} required />
                </label>
              </div>
              <div className="a-field">
                <span className="a-label" id="invite-role">
                  {tr("Papel", "Role")}
                </span>
                <div className="a-col gap-2" role="radiogroup" aria-labelledby="invite-role">
                  {ROLES.map((role) => (
                    <button
                      key={role.value}
                      type="button"
                      role="radio"
                      aria-checked={form.role === role.value}
                      className={styles.rcard}
                      onClick={() => setForm((previous) => ({ ...previous, role: role.value }))}
                    >
                      <span className={styles.roleIc}>
                        <role.icon size={16} />
                      </span>
                      <span className="a-grow">
                        <span className="a-t1 block">{tr(role.pt, role.en)}</span>
                        <p>{tr(role.aboutPt, role.aboutEn)}</p>
                      </span>
                      <span className={styles.radio} />
                    </button>
                  ))}
                </div>
              </div>
              {orgClients.length > 1 && (
                <div className="a-field">
                  <span className="a-label">
                    {tr("Também revisa", "Also reviews")}
                    <span className="opt">{tr("opcional", "optional")}</span>
                  </span>
                  <div className={styles.also}>
                    {orgClients
                      .filter((client) => client.id !== clientId)
                      .map((client) => {
                        const on = form.clientIds.includes(client.id);
                        return (
                          <button key={client.id} type="button" aria-pressed={on} className={cn("a-chip plain", on ? "a-c-ink" : "a-c-line")} onClick={() => toggleClient(client.id)}>
                            <ClientAvatar name={client.name} seed={client.slug} size={14} />
                            <span className="a-trunc">{client.name}</span>
                            {on && <Check size={12} strokeWidth={2.6} />}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
            <div className={styles.modalFoot}>
              <span className="a-grow" />
              <Button type="button" variant="ghost" onClick={() => setDialogOpen(false)} disabled={saving}>
                {tr("Cancelar", "Cancel")}
              </Button>
              <Button type="submit" disabled={saving || !form.name.trim() || !form.email.trim()}>
                {saving ? <Loader2 className="animate-spin" /> : <Send />}
                {tr("Enviar convite", "Send invite")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
