"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRightLeft,
  Check,
  ChevronDown,
  Ellipsis,
  ExternalLink,
  Loader2,
  MessageCircle,
  Plus,
  Search,
  Send,
  Share2,
  Trash2,
  UserRound,
  UserRoundX,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/v2/avatars";
import { ChannelGlyph } from "@/components/v2/channel";
import { PostThumb, postCoverUrl } from "@/components/v2/post-thumb";
import { StatusChip, StatusIcon, postState, postStateIcon, postStateLabel } from "@/components/v2/status";
import { useTr } from "@/components/v2/use-tr";
import { StateFilterChips } from "@/components/clients/state-filter-chips";
import { READY_STAGE, STAGE_OPTIONS, matchesFilter, type ClientPost, type StateFilter, type TeamMember } from "@/components/clients/types";
import { clockTime, dateKey, dayMonth, shortDate } from "@/lib/format-dates";
import type { AppLocale } from "@/lib/locale";
import { postHref } from "@/lib/routes";
import { cn } from "@/lib/utils";
import styles from "@/components/clients/clients.module.css";

const DAY = 24 * 60 * 60 * 1000;

function weekStart(value: Date | string) {
  const date = new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - date.getDay());
}

function weekRange(start: Date, locale: AppLocale) {
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  if (start.getMonth() !== end.getMonth()) {
    return locale === "pt-BR" ? `${dayMonth(start, locale)} a ${dayMonth(end, locale)}` : `${dayMonth(start, locale)} – ${dayMonth(end, locale)}`;
  }
  const month = new Intl.DateTimeFormat(locale, { month: "long" }).format(start);
  return locale === "pt-BR" ? `${start.getDate()} a ${end.getDate()} de ${month}` : `${month} ${start.getDate()}–${end.getDate()}`;
}

function formatLine(post: ClientPost, tr: (pt: string, en: string) => string) {
  const attachments = post.attachments ?? [];
  if (attachments.length === 0) return tr("Sem arte", "No creative");
  const first = attachments[0];
  const kind =
    first.type === "carousel"
      ? tr("Carrossel", "Carousel")
      : first.type === "post_stories"
        ? "Stories"
        : first.type === "reels_cover"
          ? "Reels"
          : first.label?.trim() || "Feed";
  if (attachments.length === 1) return kind;
  return `${kind} · ${tr(`${attachments.length} peças`, `${attachments.length} pieces`)}`;
}

export function ClientPostList({
  posts,
  filter,
  onFilterChange,
  clientSlug,
  version,
  members,
  onChanged,
}: {
  posts: ClientPost[];
  filter: StateFilter;
  onFilterChange: (filter: StateFilter) => void;
  clientSlug: string;
  version: string;
  members: TeamMember[];
  onChanged: () => void | Promise<void>;
}) {
  const { tr, locale } = useTr();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [assignee, setAssignee] = useState<string | null>(null); // null = todos, "" = sem responsável
  const [channel, setChannel] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<ClientPost[] | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);

  const channels = useMemo(() => Array.from(new Set(posts.map((post) => post.channel))).sort(), [posts]);
  const term = search.trim().toLowerCase();
  const scoped = posts.filter(
    (post) =>
      (!term || (post.title ?? "").toLowerCase().includes(term) || post.copyText.toLowerCase().includes(term)) &&
      (assignee === null || (post.assigneeId ?? "") === assignee) &&
      (channel === null || post.channel === channel)
  );
  const visible = scoped.filter((post) => matchesFilter(post, filter));
  const visibleIds = visible.map((post) => post.id);
  const visibleKey = visibleIds.join(",");
  const picked = visible.filter((post) => selected.has(post.id));
  const allPicked = visible.length > 0 && picked.length === visible.length;

  // Seleção acompanha o que está na tela: filtrou, sai do lote.
  useEffect(() => {
    setSelected((previous) => {
      const next = new Set([...previous].filter((id) => visibleIds.includes(id)));
      return next.size === previous.size ? previous : next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleKey]);

  const byWeek = new Map<number, ClientPost[]>();
  for (const post of visible) {
    const key = weekStart(post.scheduledAt).getTime();
    const list = byWeek.get(key);
    if (list) list.push(post);
    else byWeek.set(key, [post]);
  }
  const groups = [...byWeek.entries()].sort((a, b) => a[0] - b[0]);

  const groupLabel = (start: number) => {
    const range = weekRange(new Date(start), locale);
    if (!now) return range;
    const diff = Math.round((start - weekStart(now).getTime()) / (7 * DAY));
    const name = diff === 0 ? tr("Esta semana", "This week") : diff === 1 ? tr("Semana que vem", "Next week") : diff === -1 ? tr("Semana passada", "Last week") : null;
    return name ? `${name} · ${range}` : range;
  };

  const toggle = (id: string) =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const run = async (targets: ClientPost[], request: (post: ClientPost) => Promise<Response>) => {
    setBusy(true);
    setError(null);
    let failed: string | null = null;
    for (const post of targets) {
      try {
        const res = await request(post);
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          failed = typeof data.error === "string" ? data.error : tr("Não foi possível concluir a ação.", "Unable to complete the action.");
        }
      } catch {
        failed = tr("Erro de conexão. Tente novamente.", "Connection error. Please try again.");
      }
    }
    await onChanged();
    setBusy(false);
    setError(failed);
    if (!failed) setSelected(new Set());
  };

  const handoff = (targets: ClientPost[], change: { stage?: string; assigneeId?: string | null }) =>
    run(targets, (post) =>
      fetch(`/api/posts/${post.id}/handoff`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productionStage: change.stage ?? post.productionStage ?? "draft_copy",
          assigneeId: change.assigneeId !== undefined ? change.assigneeId : post.assigneeId,
        }),
      })
    );

  const confirmDelete = async () => {
    if (!toDelete) return;
    const targets = toDelete;
    setToDelete(null);
    await run(targets, (post) => fetch(`/api/posts/${post.id}`, { method: "DELETE" }));
  };

  const memberName = (member: TeamMember) => member.user.name?.trim() || member.user.email;

  /** Itens de "Passar adiante": etapa e responsável, para uma ou várias publicações. */
  const handoffItems = (targets: ClientPost[]) => (
    <>
      <DropdownMenuLabel>{tr("Etapa", "Stage")}</DropdownMenuLabel>
      {STAGE_OPTIONS.map((option) => {
        const Icon = postStateIcon(option.state);
        return (
          <DropdownMenuItem key={option.value} onSelect={() => handoff(targets, { stage: option.value })}>
            <Icon />
            {postStateLabel(option.state, locale)}
            {targets.length === 1 && targets[0].productionStage === option.value && <Check className="ml-auto" />}
          </DropdownMenuItem>
        );
      })}
      <DropdownMenuSeparator />
      <DropdownMenuLabel>{tr("Responsável", "Assignee")}</DropdownMenuLabel>
      {members.map((member) => (
        <DropdownMenuItem key={member.user.id} onSelect={() => handoff(targets, { assigneeId: member.user.id })}>
          <UserAvatar name={memberName(member)} image={member.user.image} seed={member.user.id} size={20} />
          <span className="a-trunc">{memberName(member)}</span>
          {targets.length === 1 && targets[0].assigneeId === member.user.id && <Check className="ml-auto" />}
        </DropdownMenuItem>
      ))}
      <DropdownMenuItem onSelect={() => handoff(targets, { assigneeId: null })}>
        <UserRoundX />
        {tr("Sem responsável", "Unassigned")}
      </DropdownMenuItem>
    </>
  );

  const clientNote = (post: ClientPost) => {
    const state = postState(post);
    if (state === "adjust") {
      const last = [...post.comments].reverse().find((comment) => comment.author === "client");
      return { text: last?.text.trim() || tr("Ajustes pedidos", "Changes requested"), warn: true };
    }
    if (state === "ok") return { text: tr("Aprovada", "Approved"), warn: false };
    if (state === "client") return { text: tr("Aguardando resposta", "Waiting for a reply"), warn: false };
    return { text: "—", warn: false };
  };

  const selectedAssignee = assignee ? members.find((member) => member.user.id === assignee) : null;

  return (
    <>
      <div className="a-toolbar flex-wrap">
        <label className={cn("a-input max-md:!w-full", styles.tsearch)}>
          <Search size={14} className="shrink-0 text-[var(--muted-ink)]" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={tr("Buscar publicação", "Search posts")}
            aria-label={tr("Buscar publicação", "Search posts")}
          />
        </label>
        {members.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="a-filter">
                <UserRound size={14} />
                <span className="a-trunc max-w-[120px]">
                  {assignee === null ? tr("Responsável", "Assignee") : assignee === "" ? tr("Sem responsável", "Unassigned") : selectedAssignee ? memberName(selectedAssignee) : tr("Responsável", "Assignee")}
                </span>
                <ChevronDown size={13} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuItem onSelect={() => setAssignee(null)}>
                <UserRound />
                {tr("Todos", "Everyone")}
                {assignee === null && <Check className="ml-auto" />}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {members.map((member) => (
                <DropdownMenuItem key={member.user.id} onSelect={() => setAssignee(member.user.id)}>
                  <UserAvatar name={memberName(member)} image={member.user.image} seed={member.user.id} size={20} />
                  <span className="a-trunc">{memberName(member)}</span>
                  {assignee === member.user.id && <Check className="ml-auto" />}
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem onSelect={() => setAssignee("")}>
                <UserRoundX />
                {tr("Sem responsável", "Unassigned")}
                {assignee === "" && <Check className="ml-auto" />}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {channels.length > 1 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="a-filter">
                {channel ? <ChannelGlyph channel={channel} size={16} /> : <Share2 size={14} />}
                {channel ?? tr("Canal", "Channel")}
                <ChevronDown size={13} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuItem onSelect={() => setChannel(null)}>
                <Share2 />
                {tr("Todos", "All")}
                {channel === null && <Check className="ml-auto" />}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {channels.map((item) => (
                <DropdownMenuItem key={item} onSelect={() => setChannel(item)}>
                  <ChannelGlyph channel={item} size={18} />
                  {item}
                  {channel === item && <Check className="ml-auto" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <span className="a-grow max-md:hidden" />
        <StateFilterChips posts={scoped} value={filter} onChange={onFilterChange} />
      </div>

      {error && (
        <div className="a-banner items-center" role="alert">
          <b className="a-grow">{error}</b>
          <button type="button" className="a-icon-btn sm" onClick={() => setError(null)} aria-label={tr("Fechar aviso", "Dismiss")}>
            <X size={14} />
          </button>
        </div>
      )}

      {visible.length === 0 ? (
        <section className="a-card a-empty">
          <span className="a-empty-ic">
            <Search size={22} />
          </span>
          <b>{tr("Nada por aqui", "Nothing here")}</b>
          <Button
            variant="outline"
            className="mt-2"
            onClick={() => {
              setSearch("");
              setAssignee(null);
              setChannel(null);
              onFilterChange("all");
            }}
          >
            {tr("Limpar filtros", "Clear filters")}
          </Button>
        </section>
      ) : (
        <section className={cn("a-card", styles.card)}>
          {/* Computador: tabela com seleção em lote. */}
          <div className={cn("max-md:hidden", styles.tblWrap)}>
            <table className="a-tbl">
              <thead>
                <tr>
                  <th style={{ width: 44 }}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={allPicked}
                      aria-label={tr("Selecionar todas", "Select all")}
                      className="a-check"
                      onClick={() => setSelected(allPicked ? new Set() : new Set(visibleIds))}
                    >
                      {allPicked && <Check size={11} strokeWidth={3.2} />}
                    </button>
                  </th>
                  <th>{tr("Publicação", "Post")}</th>
                  <th>{tr("Sai em", "Goes out")}</th>
                  <th>{tr("Canal", "Channel")}</th>
                  <th>{tr("Etapa", "Stage")}</th>
                  <th>{tr("Responsável", "Assignee")}</th>
                  <th>{tr("Cliente", "Client")}</th>
                  <th style={{ width: 56 }} />
                  <th style={{ width: 44 }} />
                </tr>
              </thead>
              <tbody>
                {groups.map(([start, list]) => [
                  <tr key={start} className="grp">
                    <td colSpan={9}>{groupLabel(start)}</td>
                  </tr>,
                  ...list.map((post) => {
                    const state = postState(post);
                    const isPicked = selected.has(post.id);
                    const title = post.title?.trim() || tr("Sem título", "Untitled");
                    const href = postHref(clientSlug, version, post.id);
                    const note = clientNote(post);
                    return (
                      <tr key={post.id} className={cn("clickable", isPicked && styles.sel)} onClick={() => router.push(href)}>
                        <td onClick={(event) => event.stopPropagation()}>
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isPicked}
                            aria-label={tr(`Selecionar ${title}`, `Select ${title}`)}
                            className="a-check"
                            onClick={() => toggle(post.id)}
                          >
                            {isPicked && <Check size={11} strokeWidth={3.2} />}
                          </button>
                        </td>
                        <td>
                          <div className={styles.titleCell}>
                            <PostThumb url={postCoverUrl(post)} size={38} radius={8} />
                            <div className="min-w-0">
                              <Link href={href} className="a-t1 a-trunc block" onClick={(event) => event.stopPropagation()}>
                                {title}
                              </Link>
                              <div className="a-t2 !mt-0.5">{formatLine(post, tr)}</div>
                            </div>
                          </div>
                        </td>
                        <td className="a-num">
                          {shortDate(post.scheduledAt, locale)} · {clockTime(post.scheduledAt, locale)}
                        </td>
                        <td>
                          <ChannelGlyph channel={post.channel} size={20} />
                        </td>
                        <td>
                          <StatusChip state={state} locale={locale} />
                        </td>
                        <td onClick={(event) => event.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              {post.assignee ? (
                                <button type="button" className="a-row max-w-[150px] gap-2" aria-label={tr("Passar adiante", "Hand off")}>
                                  <UserAvatar name={post.assignee.name || post.assignee.email} seed={post.assignee.id} size={24} />
                                  <span className="a-trunc">{(post.assignee.name || post.assignee.email).split(" ")[0]}</span>
                                </button>
                              ) : (
                                <button type="button" className={styles.unass}>
                                  <i>
                                    <Plus size={12} />
                                  </i>
                                  {tr("Atribuir", "Assign")}
                                </button>
                              )}
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-56">
                              {handoffItems([post])}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                        <td>
                          <span className={cn(styles.clientNote, note.warn && styles.warn)} title={note.warn ? note.text : undefined}>
                            {note.text}
                          </span>
                        </td>
                        <td>
                          {post.comments.length > 0 && (
                            <span className="a-row a-muted gap-1.5 text-[12.5px]" title={tr("Comentários", "Comments")}>
                              <MessageCircle size={14} />
                              {post.comments.length}
                            </span>
                          )}
                        </td>
                        <td onClick={(event) => event.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button type="button" className="a-icon-btn" aria-label={tr(`Ações de ${title}`, `Actions for ${title}`)}>
                                <Ellipsis size={16} />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56">
                              <DropdownMenuItem asChild>
                                <Link href={href}>
                                  <ExternalLink />
                                  {tr("Abrir", "Open")}
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuSub>
                                <DropdownMenuSubTrigger>
                                  <ArrowRightLeft />
                                  {tr("Passar adiante", "Hand off")}
                                </DropdownMenuSubTrigger>
                                <DropdownMenuSubContent className="w-56">{handoffItems([post])}</DropdownMenuSubContent>
                              </DropdownMenuSub>
                              {state !== "client" && state !== "ok" && (
                                <DropdownMenuItem onSelect={() => handoff([post], { stage: READY_STAGE })}>
                                  <Send />
                                  {tr("Enviar para o cliente", "Send to the client")}
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem className="a-menu-item danger" onSelect={() => setToDelete([post])}>
                                <Trash2 />
                                {tr("Excluir", "Delete")}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  }),
                ])}
              </tbody>
            </table>
          </div>

          {/* Celular: agenda por semana. */}
          <div className="md:hidden">
            {groups.map(([start, list]) => (
              <div key={start}>
                <div className={styles.mgrp}>{groupLabel(start)}</div>
                {list.map((post) => (
                  <Link key={post.id} href={postHref(clientSlug, version, post.id)} className="a-list-row !pl-4">
                    <PostThumb url={postCoverUrl(post)} size={44} radius={9} />
                    <div className="a-grow">
                      <div className="a-t1 a-trunc">{post.title?.trim() || tr("Sem título", "Untitled")}</div>
                      <div className="a-t2">
                        <ChannelGlyph channel={post.channel} size={15} />
                        <span className="a-trunc">
                          {dateKey(post.scheduledAt) === (now ? dateKey(now) : "") ? tr("hoje", "today") : shortDate(post.scheduledAt, locale)} · {clockTime(post.scheduledAt, locale)}
                        </span>
                      </div>
                    </div>
                    <StatusIcon state={postState(post)} locale={locale} size={26} />
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}

      {picked.length > 0 && (
        <div className={cn("max-md:hidden", styles.bulk)} role="toolbar" aria-label={tr("Ações em lote", "Bulk actions")}>
          <b>{picked.length === 1 ? tr("1 selecionada", "1 selected") : tr(`${picked.length} selecionadas`, `${picked.length} selected`)}</b>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={styles.bbtn} disabled={busy}>
                <ArrowRightLeft size={15} />
                {tr("Passar adiante", "Hand off")}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" side="top" className="w-56">
              {handoffItems(picked)}
            </DropdownMenuContent>
          </DropdownMenu>
          <button type="button" className={styles.bbtn} disabled={busy} onClick={() => setToDelete(picked)}>
            <Trash2 size={15} />
            {tr("Excluir", "Delete")}
          </button>
          <span className={styles.bsep} />
          <button type="button" className={cn(styles.bbtn, styles.pri)} disabled={busy} onClick={() => handoff(picked, { stage: READY_STAGE })}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
            {tr("Enviar para o cliente", "Send to the client")}
          </button>
          <button type="button" className={cn(styles.bbtn, styles.icon)} onClick={() => setSelected(new Set())} aria-label={tr("Limpar seleção", "Clear selection")}>
            <X size={16} />
          </button>
        </div>
      )}

      <Dialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent className="w-[420px]">
          <DialogHeader>
            <DialogTitle>
              {toDelete?.length === 1
                ? tr("Excluir esta publicação?", "Delete this post?")
                : tr(`Excluir ${toDelete?.length ?? 0} publicações?`, `Delete ${toDelete?.length ?? 0} posts?`)}
            </DialogTitle>
            <DialogDescription>
              {tr("Artes, comentários e histórico de aprovação vão junto e não voltam.", "Creatives, comments and approval history go with it and can't be restored.")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button variant="ghost" onClick={() => setToDelete(null)}>
              {tr("Cancelar", "Cancel")}
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              <Trash2 />
              {tr("Excluir", "Delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
