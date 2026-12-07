"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Crown,
  Ellipsis,
  Info,
  Mail,
  Search,
  Send,
  ShieldCheck,
  UserMinus,
  UserPlus,
  UserRound,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/v2/avatars";
import { useTr } from "@/components/v2/use-tr";
import { timeAgo } from "@/lib/format-dates";
import { cn } from "@/lib/utils";
import styles from "./team.module.css";

interface MemberData {
  id: string;
  role: string;
  acceptedAt: string | null;
  createdAt: string;
  user: { id: string; name: string | null; email: string; image: string | null };
}

type Role = "owner" | "admin" | "member";
type Seats = { used: number; limit: number | null; planLabel: string | null };
type Load = Record<string, { production: number; adjust: number }>;

const ROLE_ICON: Record<Role, LucideIcon> = { owner: Crown, admin: ShieldCheck, member: UserRound };

export function TeamView() {
  const { tr, locale } = useTr();
  const [members, setMembers] = useState<MemberData[]>([]);
  const [load, setLoad] = useState<Load>({});
  const [seatInfo, setSeatInfo] = useState<Omit<Seats, "used"> | null>(null);
  const [viewer, setViewer] = useState<{ membershipId: string; role: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState("");
  const [errorIsLimit, setErrorIsLimit] = useState(false);
  const [inviteEmailWarning, setInviteEmailWarning] = useState<string | null>(null);

  const [pageError, setPageError] = useState("");
  const [removing, setRemoving] = useState<MemberData | null>(null);
  const [busy, setBusy] = useState(false);

  const isOwner = viewer?.role === "owner";
  const roleLabel = (role: string) =>
    role === "owner" ? tr("Proprietário", "Owner") : role === "admin" ? tr("Administrador", "Admin") : tr("Membro", "Member");
  /** No celular o papel cabe ao lado do nome com o rótulo curto. */
  const roleText = (role: string) =>
    role === "admin" ? (
      <>
        <span className="max-md:hidden">{roleLabel(role)}</span>
        <span className="md:hidden">Admin</span>
      </>
    ) : (
      roleLabel(role)
    );

  // Espelha a API: só o owner mexe em admins; ninguém mexe no owner nem em si mesmo.
  const canManageMember = (member: MemberData) => {
    if (!viewer || member.role === "owner" || member.id === viewer.membershipId) return false;
    return isOwner || member.role === "member";
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/team");
        if (!response.ok) throw new Error("Failed to fetch");
        const data = await response.json();
        if (cancelled) return;
        setMembers(data.members ?? []);
        setViewer(data.viewer ?? null);
        setLoad(data.load ?? {});
        setSeatInfo(data.seats ? { limit: data.seats.limit, planLabel: data.seats.planLabel } : null);
      } catch (err) {
        console.error("Error fetching team:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const used = members.length;
  const limit = seatInfo?.limit ?? null;
  const full = limit !== null && used >= limit;

  const resetInvite = () => {
    setInviteEmail("");
    setInviteName("");
    setInviteRole("member");
    setError("");
    setErrorIsLimit(false);
  };

  const handleInvite = async () => {
    setError("");
    setErrorIsLimit(false);
    setInviting(true);
    try {
      const response = await fetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, name: inviteName, role: inviteRole }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || tr("Erro ao convidar membro", "Unable to invite member"));
        setErrorIsLimit(data.code === "PLAN_LIMIT_REACHED");
        return;
      }
      setMembers((prev) => [...prev, data.member]);
      setInviteEmailWarning(data.emailSent === false ? inviteEmail : null);
      setInviteOpen(false);
      resetInvite();
    } catch {
      setError(tr("Erro ao convidar membro", "Unable to invite member"));
    } finally {
      setInviting(false);
    }
  };

  const handleChangeRole = async (memberId: string, newRole: "admin" | "member") => {
    setPageError("");
    try {
      const response = await fetch(`/api/team/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });
      const data = await response.json();
      if (!response.ok) {
        setPageError(data.error || tr("Erro ao alterar função", "Unable to change role"));
        return;
      }
      setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, role: newRole } : m)));
    } catch {
      setPageError(tr("Erro ao alterar função", "Unable to change role"));
    }
  };

  const handleRemoveMember = async () => {
    if (!removing) return;
    setPageError("");
    setBusy(true);
    try {
      const response = await fetch(`/api/team/${removing.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        setPageError(data.error || tr("Erro ao remover membro", "Unable to remove member"));
        return;
      }
      setMembers((prev) => prev.filter((m) => m.id !== removing.id));
    } catch {
      setPageError(tr("Erro ao remover membro", "Unable to remove member"));
    } finally {
      setBusy(false);
      setRemoving(null);
    }
  };

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = term
      ? members.filter((m) => (m.user.name?.toLowerCase() || "").includes(term) || m.user.email.toLowerCase().includes(term))
      : members;
    // Quem já entrou primeiro; convites pendentes no fim.
    const rank = (m: MemberData) => (!m.acceptedAt ? 3 : m.role === "owner" ? 0 : m.role === "admin" ? 1 : 2);
    return [...list].sort((a, b) => rank(a) - rank(b));
  }, [members, search]);

  const lede = loading
    ? " "
    : limit === null
      ? used === 1
        ? tr("1 usuário", "1 user")
        : tr(`${used} usuários`, `${used} users`)
      : seatInfo?.planLabel
        ? tr(`${used} de ${limit} usuários no plano ${seatInfo.planLabel}`, `${used} of ${limit} users on the ${seatInfo.planLabel} plan`)
        : tr(`${used} de ${limit} usuários no teste grátis`, `${used} of ${limit} users on the free trial`);

  const roleOptions: Array<{ id: "member" | "admin"; icon: LucideIcon; title: string; text: string }> = [
    { id: "member", icon: UserRound, title: tr("Membro", "Member"), text: tr("Trabalha nas publicações e no fluxo de aprovação.", "Works on posts and the approval flow.") },
    ...(isOwner
      ? [{ id: "admin" as const, icon: ShieldCheck, title: tr("Administrador", "Admin"), text: tr("Também gerencia clientes, time e cobrança.", "Also manages clients, team and billing.") }]
      : []),
  ];

  return (
    <main className="a-page">
      <div className="a-page-head">
        <div className="min-w-0">
          <h1 className="a-h1">{tr("Time", "Team")}</h1>
          <p className={cn("a-lede whitespace-nowrap", full && "font-semibold !text-[var(--coral-ink)]")}>{lede}</p>
        </div>
        <div className={cn("a-actions", styles.actions)}>
          {members.length > 1 && (
            <label className={cn("a-input", styles.search)}>
              <Search size={15} className="shrink-0 text-[var(--muted-ink)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr("Buscar pessoa", "Search people")}
                aria-label={tr("Buscar pessoa", "Search people")}
              />
            </label>
          )}
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus />
            {tr("Convidar", "Invite")}
          </Button>
        </div>
      </div>

      {inviteEmailWarning && (
        <div role="status" className="a-banner warn items-start">
          <Mail size={16} className="mt-0.5 shrink-0" />
          <span className="min-w-0 flex-1">
            {tr(
              `O convite para ${inviteEmailWarning} foi criado, mas o e-mail não foi enviado. Avise a pessoa para entrar no Approove com esse e-mail.`,
              `The invite for ${inviteEmailWarning} was created, but the email wasn't sent. Let them know to sign in to Approove with that email.`
            )}
          </span>
          <button type="button" className="a-icon-btn sm" onClick={() => setInviteEmailWarning(null)} aria-label={tr("Fechar", "Dismiss")}>
            <X size={14} />
          </button>
        </div>
      )}

      {pageError && (
        <div role="alert" className="a-banner items-center">
          <span className="min-w-0 flex-1">{pageError}</span>
          <button type="button" className="a-icon-btn sm" onClick={() => setPageError("")} aria-label={tr("Fechar", "Dismiss")}>
            <X size={14} />
          </button>
        </div>
      )}

      <section className={cn("a-card", styles.tableWrap)}>
        {loading ? (
          <div>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex h-14 items-center gap-3 border-b border-[var(--line-2)] px-[18px] last:border-b-0">
                <Skeleton className="h-[34px] w-[34px] rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-40" />
                  <Skeleton className="h-3 w-56" />
                </div>
                <Skeleton className="h-7 w-24 rounded-[9px]" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="a-empty">
            <span className="a-empty-ic">
              <UsersRound size={22} />
            </span>
            <b>{search ? tr("Ninguém encontrado", "No one found") : tr("Nenhum membro na equipe", "No team members yet")}</b>
          </div>
        ) : (
          <table className="a-tbl">
            <colgroup>
              <col className={styles.colPerson} />
              <col className={styles.colLoad} />
              <col className={styles.colRole} />
              <col className={styles.colSince} />
              <col className={styles.colMenu} />
            </colgroup>
            <thead>
              <tr>
                <th>{tr("Pessoa", "Person")}</th>
                <th>{tr("Em mãos agora", "In hand now")}</th>
                <th>{tr("Papel", "Role")}</th>
                <th>{tr("No time", "Joined")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((member) => {
                const pending = !member.acceptedAt;
                const role = (member.role in ROLE_ICON ? member.role : "member") as Role;
                const RoleIcon = ROLE_ICON[role];
                const manageable = canManageMember(member);
                const canChangeRole = manageable && isOwner;
                const mine = load[member.user.id];
                const display = member.user.name || member.user.email;
                const isYou = member.id === viewer?.membershipId;
                return (
                  <tr key={member.id}>
                    <td>
                      <div className={styles.person}>
                        {pending ? (
                          <span className={styles.pending}>
                            <Mail size={15} />
                          </span>
                        ) : (
                          <UserAvatar name={member.user.name || member.user.email} image={member.user.image} seed={member.user.id} size={34} />
                        )}
                        <div className={styles.personText}>
                          <div className="a-t1">
                            {display}
                            {isYou && <span className={styles.you}> · {tr("você", "you")}</span>}
                          </div>
                          <div className="a-t2 !block" style={{ marginTop: 1 }}>
                            {pending
                              ? tr(`Convite enviado ${timeAgo(member.createdAt, locale)}`, `Invited ${timeAgo(member.createdAt, locale)}`) +
                                (member.user.name ? ` · ${member.user.email}` : "")
                              : member.user.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      {mine && (mine.production > 0 || mine.adjust > 0) ? (
                        <span className={styles.load}>
                          {mine.production > 0 && (
                            <span className="a-chip plain a-c-purple">{tr(`${mine.production} em produção`, `${mine.production} in production`)}</span>
                          )}
                          {mine.adjust > 0 && (
                            <span className="a-chip plain a-c-coral">{tr(`${mine.adjust} com ajuste`, `${mine.adjust} with changes`)}</span>
                          )}
                        </span>
                      ) : (
                        <span className="a-muted">—</span>
                      )}
                    </td>
                    <td>
                      {canChangeRole ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button type="button" className={cn("a-filter", styles.role)} aria-label={tr(`Papel de ${display}`, `Role of ${display}`)}>
                              <RoleIcon size={14} />
                              {roleText(role)}
                              <ChevronDown size={13} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start">
                            {(["member", "admin"] as const).map((option) => {
                              const OptionIcon = ROLE_ICON[option];
                              return (
                                <DropdownMenuItem key={option} onClick={() => option !== role && handleChangeRole(member.id, option)}>
                                  <OptionIcon />
                                  {roleLabel(option)}
                                  {option === role && <Check className="ml-auto" />}
                                </DropdownMenuItem>
                              );
                            })}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : (
                        <span className={cn("a-filter", styles.role, styles.roleStatic)}>
                          <RoleIcon size={14} />
                          {roleText(role)}
                        </span>
                      )}
                    </td>
                    <td className="a-muted">
                      {pending
                        ? "—"
                        : new Date(member.createdAt).toLocaleDateString(locale, { month: "short", year: "numeric" }).replace(/\.| de /g, " ").replace(/\s+/g, " ")}
                    </td>
                    <td>
                      {manageable && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button type="button" className="a-icon-btn" aria-label={tr(`Ações para ${display}`, `Actions for ${display}`)}>
                              <Ellipsis size={16} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {isOwner && member.role === "member" && (
                              <DropdownMenuItem onClick={() => handleChangeRole(member.id, "admin")}>
                                <ShieldCheck />
                                {tr("Promover a Administrador", "Promote to Admin")}
                              </DropdownMenuItem>
                            )}
                            {isOwner && member.role === "admin" && (
                              <DropdownMenuItem onClick={() => handleChangeRole(member.id, "member")}>
                                <UserRound />
                                {tr("Rebaixar a Membro", "Change to Member")}
                              </DropdownMenuItem>
                            )}
                            {isOwner && <DropdownMenuSeparator />}
                            <DropdownMenuItem className="text-[var(--coral-ink)] focus:text-[var(--coral-ink)]" onClick={() => setRemoving(member)}>
                              {pending ? <X /> : <UserMinus />}
                              {pending ? tr("Cancelar convite", "Cancel invitation") : tr("Remover da equipe", "Remove from team")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <div className={styles.note}>
        <Info size={15} />
        <span>
          {tr(
            "Revisores dos clientes não contam aqui: são ilimitados e ficam na aba Revisores de cada cliente.",
            "Client reviewers don't count here: they are unlimited and live in each client's Reviewers tab."
          )}
        </span>
      </div>

      <Dialog
        open={inviteOpen}
        onOpenChange={(open) => {
          setInviteOpen(open);
          if (!open) resetInvite();
        }}
      >
        <DialogContent className="max-w-[460px]">
          <DialogHeader className="text-left">
            <DialogTitle>{tr("Convidar para o time", "Invite to the team")}</DialogTitle>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (inviteEmail && inviteName && !inviting) handleInvite();
            }}
          >
            <div className="a-field">
              <label className="a-label" htmlFor="invite-email">
                {tr("E-mail", "Email")}
              </label>
              <label className="a-input">
                <Mail size={15} className="shrink-0 text-[var(--muted-ink)]" />
                <input
                  id="invite-email"
                  type="email"
                  autoFocus
                  autoComplete="off"
                  placeholder={tr("nome@agencia.com", "name@agency.com")}
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </label>
            </div>
            <div className="a-field">
              <label className="a-label" htmlFor="invite-name">
                {tr("Nome", "Name")}
              </label>
              <input
                id="invite-name"
                className="a-input"
                type="text"
                autoComplete="off"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
              />
            </div>
            <div className="a-field">
              <span className="a-label">{tr("Papel", "Role")}</span>
              <div className="flex flex-col gap-2" role="radiogroup" aria-label={tr("Papel", "Role")}>
                {roleOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={inviteRole === option.id}
                    className={styles.rcard}
                    onClick={() => setInviteRole(option.id)}
                  >
                    <span className={styles.ric}>
                      <option.icon size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="a-t1 block">{option.title}</span>
                      <p>{option.text}</p>
                    </span>
                    <span className={styles.radio} />
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div role="alert" className="a-banner items-center">
                <span className="min-w-0 flex-1">{error}</span>
                {errorIsLimit && (
                  <Link href="/dashboard/settings" className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-bold underline-offset-2 hover:underline">
                    {tr("Ver planos", "View plans")}
                    <ArrowRight size={14} />
                  </Link>
                )}
              </div>
            )}

            <div className={styles.foot}>
              <span className={cn("a-help", full && styles.full)}>
                {limit === null
                  ? ""
                  : full
                    ? tr(`${used} de ${limit} vagas ocupadas.`, `${used} of ${limit} seats taken.`)
                    : tr(`Vai ocupar a vaga ${used + 1} de ${limit}.`, `Takes seat ${used + 1} of ${limit}.`)}
              </span>
              <Button type="button" variant="ghost" onClick={() => setInviteOpen(false)} disabled={inviting}>
                {tr("Cancelar", "Cancel")}
              </Button>
              <Button type="submit" disabled={!inviteEmail || !inviteName || inviting}>
                <Send />
                {inviting ? tr("Enviando…", "Sending…") : tr("Enviar convite", "Send invitation")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={removing !== null} onOpenChange={(open) => !open && !busy && setRemoving(null)}>
        <DialogContent className="max-w-[420px]">
          <DialogHeader className="text-left">
            <DialogTitle>
              {removing && !removing.acceptedAt ? tr("Cancelar convite?", "Cancel invitation?") : tr("Remover da equipe?", "Remove from team?")}
            </DialogTitle>
          </DialogHeader>
          <p className="text-[14px] text-[var(--ink-2)]">
            {removing && !removing.acceptedAt
              ? tr(`${removing.user.email} não poderá mais entrar na agência.`, `${removing.user.email} will no longer be able to join the agency.`)
              : tr(
                  `${removing?.user.name || removing?.user.email || ""} perde o acesso à agência.`,
                  `${removing?.user.name || removing?.user.email || ""} loses access to the agency.`
                )}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRemoving(null)} disabled={busy}>
              {tr("Voltar", "Back")}
            </Button>
            <Button variant="destructive" onClick={handleRemoveMember} disabled={busy}>
              {removing && !removing.acceptedAt ? <X /> : <UserMinus />}
              {removing && !removing.acceptedAt ? tr("Cancelar convite", "Cancel invitation") : tr("Remover", "Remove")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
