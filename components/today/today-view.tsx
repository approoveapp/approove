"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CornerDownRight,
  MapPin,
  MessageSquareWarning,
  Plus,
  Send,
  Sparkles,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ClientAvatar, UserAvatar } from "@/components/v2/avatars";
import { ChannelGlyph } from "@/components/v2/channel";
import { PostThumb } from "@/components/v2/post-thumb";
import {
  POST_STATES,
  StatusChip,
  StatusIcon,
  postStateColor,
  postStateIcon,
  postStateLabel,
  postStateToneClass,
  type PostState,
} from "@/components/v2/status";
import { useTr } from "@/components/v2/use-tr";
import { FirstSteps } from "@/components/first-steps";
import { cn } from "@/lib/utils";
import { clientHref, importHref, newPostHref, postHref } from "@/lib/routes";
import { clockTime, shortDate, timeAgo } from "@/lib/format-dates";
import type { ActivityItem, ClientNote, OverviewClient, OverviewPost, WaitingClient } from "@/lib/workspace-overview";
import styles from "./today.module.css";

export interface TodayData {
  userName: string;
  userId: string;
  canManage: boolean;
  aiImport: boolean;
  clients: OverviewClient[];
  posts: OverviewPost[];
  needsYou: string[];
  notes: Record<string, ClientNote>;
  waiting: WaitingClient[];
  activity: ActivityItem[];
  origin: string;
}

const DAY = 24 * 60 * 60 * 1000;
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

type Filter = "all" | "adjust" | "review" | "production";

const ACTIVITY_META: Record<string, { icon: LucideIcon; color: string }> = {
  approved: { icon: CircleCheck, color: "var(--green)" },
  changes_requested: { icon: MapPin, color: "var(--coral)" },
  submitted_for_review: { icon: Send, color: "var(--amber)" },
  approval_invalidated: { icon: Undo2, color: "var(--purple)" },
};

/** Página Hoje: o que espera por você, o que está com os clientes e a semana. */
export function TodayView({ data }: { data: TodayData }) {
  const { tr, locale } = useTr();
  // Datas dependem do fuso de quem vê: só renderizam depois de montar no navegador.
  const [now, setNow] = useState<Date | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  useEffect(() => setNow(new Date()), []);

  const clientsById = useMemo(() => new Map(data.clients.map((client) => [client.id, client])), [data.clients]);

  const fmt = useMemo(
    () => ({
      long: new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }),
      weekday: new Intl.DateTimeFormat(locale, { weekday: "short" }),
      month: new Intl.DateTimeFormat(locale, { month: "long" }),
    }),
    [locale]
  );
  const ago = (iso: string) => (now ? timeAgo(iso, locale, now) : "");

  const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
  const clean = (value: string) => value.replace(/\./g, "");

  if (!now) {
    return (
      <main className="a-page" aria-busy="true">
        <div className="h-[86px]" />
        <div className="a-card h-[118px] animate-pulse" />
        <div className="a-card h-[320px] animate-pulse" />
      </main>
    );
  }

  const today = startOfDay(now);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const hour = now.getHours();
  const greeting = hour < 12 ? tr("Bom dia", "Good morning") : hour < 18 ? tr("Boa tarde", "Good afternoon") : tr("Boa noite", "Good evening");
  const firstName = data.userName.trim().split(/\s+/)[0] ?? "";

  const needsSet = new Set(data.needsYou);
  const queue = data.posts
    .filter((post) => needsSet.has(post.id))
    .sort((a, b) => {
      const rank = (post: OverviewPost) => (post.state === "adjust" ? 0 : post.state === "review" ? 1 : 2);
      return rank(a) - rank(b) || a.scheduledAt.localeCompare(b.scheduledAt);
    });
  const counts = {
    adjust: queue.filter((post) => post.state === "adjust").length,
    review: queue.filter((post) => post.state === "review").length,
    production: queue.filter((post) => post.state === "copy" || post.state === "design").length,
  };
  const shownQueue = queue.filter((post) =>
    filter === "all" ? true : filter === "production" ? post.state === "copy" || post.state === "design" : post.state === filter
  );
  const waitingTotal = data.waiting.reduce((sum, item) => sum + item.waiting, 0);

  // Produção do mês corrente em diante.
  const current = data.posts.filter((post) => new Date(post.scheduledAt) >= monthStart);
  const byState = (state: PostState) => current.filter((post) => post.state === state);
  const pipelineHint = (state: PostState): string => {
    const list = byState(state);
    if (list.length === 0) return "";
    if (state === "copy" || state === "design") {
      const unassigned = list.filter((post) => !post.assigneeId).length;
      if (unassigned > 0) return tr(`${unassigned} sem responsável`, `${unassigned} unassigned`);
      const next = list.find((post) => new Date(post.scheduledAt) >= today);
      if (next) {
        const days = Math.round((startOfDay(new Date(next.scheduledAt)).getTime() - today.getTime()) / DAY);
        return days === 0 ? tr("1 sai hoje", "1 goes out today") : tr(`a próxima sai em ${days} d`, `next one in ${days} d`);
      }
      return "";
    }
    if (state === "review") {
      const mine = list.filter((post) => needsSet.has(post.id)).length;
      return mine > 0 ? tr(mine === 1 ? "espera por você" : "esperam por você", "waiting for you") : "";
    }
    if (state === "client") {
      const oldest = list.reduce((acc, post) => (post.movedAt < acc ? post.movedAt : acc), list[0].movedAt);
      const days = Math.max(0, Math.round((now.getTime() - new Date(oldest).getTime()) / DAY));
      return days === 0 ? tr("enviadas hoje", "sent today") : tr(`há ${days} d, a mais antiga`, `oldest: ${days} d ago`);
    }
    if (state === "adjust") {
      const names = [...new Set(list.map((post) => clientsById.get(post.clientId)?.name).filter(Boolean))];
      return names.length === 1 ? (names[0] as string) : tr(`${names.length} clientes`, `${names.length} clients`);
    }
    return tr(`em ${fmt.month.format(now)}`, `in ${fmt.month.format(now)}`);
  };

  // Semana corrente, de domingo a sábado.
  const weekStart = new Date(today.getTime() - today.getDay() * DAY);
  const weekDays = Array.from({ length: 7 }, (_, index) => new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + index));
  const postsOn = (day: Date) => data.posts.filter((post) => sameDay(new Date(post.scheduledAt), day));
  const upcomingDays = Array.from({ length: 7 }, (_, index) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + index))
    .map((day) => ({ day, posts: postsOn(day) }))
    .filter((group) => group.posts.length > 0)
    .slice(0, 3);
  const dayLabel = (day: Date) => {
    const diff = Math.round((day.getTime() - today.getTime()) / DAY);
    if (diff === 0) return tr("Hoje", "Today");
    if (diff === 1) return tr("Amanhã", "Tomorrow");
    return shortDate(day, locale);
  };

  const withAi = data.aiImport && data.clients.length > 0;
  const firstStepsClients = data.clients.map((client) => ({
    slug: client.slug,
    latestToken: client.token ?? undefined,
    versions: [{ version: client.version }],
    stats: { approved: client.counts.ok, adjustments: client.counts.adjust, total: client.total },
  }));

  const reminder = (client: OverviewClient, waiting: number) => {
    const link = `${window.location.origin || data.origin}/c/${client.slug}/${client.version}?t=${client.token}`;
    const text = tr(
      `Oi! ${waiting === 1 ? "Tem 1 publicação" : `Tem ${waiting} publicações`} de ${client.name} esperando a sua aprovação: ${link}`,
      `Hi! ${waiting === 1 ? "1 post" : `${waiting} posts`} for ${client.name} ${waiting === 1 ? "is" : "are"} waiting for your approval: ${link}`
    );
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  return (
    <main className="a-page">
      <div className="a-page-head">
        <div>
          <div className="a-eyebrow">{capitalize(fmt.long.format(now))}</div>
          <h1 className="a-h1 mt-2">
            {greeting}
            {firstName ? `, ${firstName}` : ""}.
          </h1>
          <p className="a-lede">
            {queue.length === 0 ? (
              tr("Nada esperando por você agora.", "Nothing is waiting for you right now.")
            ) : (
              <>
                <b>{queue.length === 1 ? tr("1 publicação", "1 post") : tr(`${queue.length} publicações`, `${queue.length} posts`)}</b>{" "}
                {queue.length === 1 ? tr("espera por você.", "is waiting for you.") : tr("esperam por você.", "are waiting for you.")}
              </>
            )}{" "}
            {waitingTotal > 0 &&
              (waitingTotal === 1
                ? tr("Outra está com o cliente.", "Another one is with the client.")
                : tr(`Outras ${waitingTotal} estão com os clientes.`, `Another ${waitingTotal} are with clients.`))}
          </p>
        </div>
        {data.clients.length > 0 && (
          <div className="a-actions">
            {withAi && (
              <ClientPicker clients={data.clients} label={tr("Importar com IA em", "Import with AI for")} href={(client) => importHref(client.slug)}>
                <button type="button" className="a-btn a-btn-ai">
                  <Sparkles size={16} />
                  {tr("Importar com IA", "Import with AI")}
                </button>
              </ClientPicker>
            )}
            <ClientPicker clients={data.clients} label={tr("Nova publicação em", "New post for")} href={(client) => newPostHref(client.slug, client.version)}>
              <button type="button" className="a-btn a-btn-primary">
                <Plus size={16} strokeWidth={2.2} />
                {tr("Nova publicação", "New post")}
              </button>
            </ClientPicker>
          </div>
        )}
      </div>

      {data.canManage && <FirstSteps clients={firstStepsClients} aiImport={data.aiImport} />}

      {data.clients.length > 0 && (
        <section className="a-card" aria-label={tr("Produção do mês", "This month's production")}>
          <div className={styles.pipe}>
            {POST_STATES.map((state, index) => {
              const Icon = postStateIcon(state);
              const count = byState(state).length;
              return (
                <Link key={state} href={`/dashboard/calendar?state=${state}`} className={styles.cell}>
                  {index > 0 && (
                    <span className={styles.arrow} aria-hidden="true">
                      {index === POST_STATES.length - 1 ? <Check size={11} strokeWidth={2.4} /> : <ChevronRight size={11} strokeWidth={2.4} />}
                    </span>
                  )}
                  <span className={styles.lab}>
                    <span className={cn(styles.ic, postStateToneClass(state))}>
                      <Icon size={13} strokeWidth={2} />
                    </span>
                    <span>{state === "ok" ? tr("Aprovadas", "Approved") : postStateLabel(state, locale)}</span>
                  </span>
                  <span className={cn(styles.n, count === 0 && styles.zero)}>{count}</span>
                  <span className={styles.hint}>{pipelineHint(state)}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {data.clients.length > 0 && (
        <div className={styles.cols}>
          <div className={styles.stack}>
            <section className={cn("a-card", styles.lastRadius)}>
              <div className="a-card-head">
                <h2 className="a-h2">{tr("Precisa de você", "Needs you")}</h2>
                <span className="a-count">{queue.length}</span>
                <span className="a-grow" />
                {queue.length > 0 && (
                  <div className={cn("a-seg", styles.hideSm)} role="group" aria-label={tr("Filtrar", "Filter")}>
                    {(
                      [
                        ["all", tr("Tudo", "All"), 0],
                        ["adjust", tr("Ajustes", "Changes"), counts.adjust],
                        ["review", tr("Revisão", "Review"), counts.review],
                        ["production", tr("Produção", "Production"), counts.production],
                      ] as Array<[Filter, string, number]>
                    )
                      .filter(([key, , n]) => key === "all" || n > 0)
                      .map(([key, label, n]) => (
                        <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
                          {label}
                          {key !== "all" && <span className="n">{n}</span>}
                        </button>
                      ))}
                  </div>
                )}
              </div>
              {queue.length === 0 ? (
                <div className="a-empty border-t border-[var(--line-2)]">
                  <span className="a-empty-ic a-c-green">
                    <Check size={22} />
                  </span>
                  <b>{tr("Tudo em dia", "All caught up")}</b>
                  <span>{tr("Quando um cliente pedir ajustes ou algo chegar para revisão, aparece aqui.", "Client change requests and posts to review show up here.")}</span>
                </div>
              ) : (
                shownQueue.map((post) => {
                  const client = clientsById.get(post.clientId);
                  if (!client) return null;
                  const note = data.notes[post.id];
                  return (
                    <Link key={post.id} href={postHref(client.slug, client.version, post.id)} className="a-list-row">
                      <PostThumb url={post.cover} size={46} radius={9} />
                      <div className="a-grow">
                        <div className="a-t1 a-trunc">{post.title || tr("Sem título", "Untitled")}</div>
                        <div className="a-t2">
                          <ClientAvatar name={client.name} seed={client.slug} size={15} />
                          <span className="a-trunc">{client.name}</span>
                          <span className="sep" />
                          <ChannelGlyph channel={post.channel} size={16} />
                          <span className="sep" />
                          <span>{tr("sai", "goes out")} {shortDate(post.scheduledAt, locale)}</span>
                        </div>
                        {note && (note.text.trim() || note.openPins > 0) && (
                          <div className={styles.quote}>
                            {note.text.trim() ? <CornerDownRight size={13} className="flex-none" /> : <MessageSquareWarning size={13} className="flex-none" />}
                            {note.text.trim() && <span>“{note.text.trim()}”</span>}
                            {note.openPins > 0 && (
                              <b>
                                {note.text.trim() ? "· " : ""}
                                {note.openPins === 1 ? tr("1 pin", "1 pin") : tr(`${note.openPins} pins`, `${note.openPins} pins`)}
                              </b>
                            )}
                          </div>
                        )}
                      </div>
                      <StatusChip state={post.state} locale={locale} className="max-sm:hidden" />
                      <StatusIcon state={post.state} locale={locale} size={26} className="sm:hidden" />
                      {post.assignee ? (
                        <UserAvatar name={post.assignee.name ?? post.assignee.email} image={post.assignee.image} seed={post.assignee.id} size={24} className="max-sm:hidden" />
                      ) : (
                        <span className="w-6 max-sm:hidden" />
                      )}
                      <span className="a-when w-[64px] max-md:hidden">{ago(post.movedAt)}</span>
                      <ChevronRight size={15} className="flex-none text-[var(--muted-ink)] max-sm:hidden" />
                    </Link>
                  );
                })
              )}
            </section>

            {data.waiting.length > 0 && (
              <section className={cn("a-card", styles.lastRadius)}>
                <div className="a-card-head">
                  <h2 className="a-h2">{tr("Com o cliente", "With the client")}</h2>
                  <span className="a-count">{waitingTotal}</span>
                  <span className="a-grow" />
                  <span className="text-[12.5px] text-[var(--muted-ink)] max-sm:hidden">{tr("enviadas e ainda sem resposta", "sent and still unanswered")}</span>
                </div>
                {data.waiting.map((item) => {
                  const client = clientsById.get(item.clientId);
                  if (!client) return null;
                  const days = item.oldestSentAt ? Math.max(0, Math.round((now.getTime() - new Date(item.oldestSentAt).getTime()) / DAY)) : 0;
                  const access = item.lastAccess
                    ? tr(`${item.lastAccess.name.split(" ")[0]} abriu o link ${ago(item.lastAccess.at)}`, `${item.lastAccess.name.split(" ")[0]} opened the link ${ago(item.lastAccess.at)}`)
                    : null;
                  return (
                    <div key={item.clientId} className="a-list-row">
                      <Link href={clientHref(client.slug)} className="contents">
                        <ClientAvatar name={client.name} seed={client.slug} size={36} />
                        <div className="a-grow">
                          <div className="a-t1 a-trunc">{client.name}</div>
                          <div className="a-t2">
                            <span>{item.waiting === 1 ? tr("1 publicação", "1 post") : tr(`${item.waiting} publicações`, `${item.waiting} posts`)}</span>
                            {access && (
                              <>
                                <span className="sep" />
                                <span className="a-trunc">{access}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </Link>
                      <div className="flex flex-col items-end gap-[5px] max-md:hidden">
                        <span className={styles.pips} aria-hidden="true">
                          {Array.from({ length: Math.min(item.sent, 12) }, (_, index) => (
                            <i key={index} className={index < item.reviewed ? styles.g : undefined} />
                          ))}
                        </span>
                        <span className="a-when">
                          {tr(`${item.reviewed} de ${item.sent} ${item.sent === 1 ? "revisada" : "revisadas"}`, `${item.reviewed} of ${item.sent} reviewed`)}
                        </span>
                      </div>
                      <span className="a-chip a-c-amber max-sm:hidden">
                        {days === 0 ? tr("hoje", "today") : tr(`há ${days} ${days === 1 ? "dia" : "dias"}`, `${days} ${days === 1 ? "day" : "days"} ago`)}
                      </span>
                      {client.token && (
                        <a className="a-btn a-btn-outline sm" href={reminder(client, item.waiting)} target="_blank" rel="noopener noreferrer">
                          <BellRing size={14} />
                          {tr("Lembrar", "Remind")}
                        </a>
                      )}
                    </div>
                  );
                })}
              </section>
            )}
          </div>

          <div className={styles.stack}>
            <section className={cn("a-card", styles.lastRadius)}>
              <div className="a-card-head">
                <h2 className="a-h2">{tr("Esta semana", "This week")}</h2>
                <span className="a-grow" />
                <Link className="a-link text-[12.5px]" href="/dashboard/calendar">
                  {tr("Calendário", "Calendar")}
                  <ArrowRight size={13} />
                </Link>
              </div>
              <div className={styles.week}>
                {weekDays.map((day) => {
                  const states = [...new Set(postsOn(day).map((post) => post.state))].slice(0, 4);
                  return (
                    <div key={day.toISOString()} className={cn(styles.wd, sameDay(day, today) && styles.today)}>
                      <small>{clean(fmt.weekday.format(day))}</small>
                      <b>{day.getDate()}</b>
                      <span className={styles.dots}>
                        {states.map((state) => (
                          <i key={state} style={{ background: postStateColor(state) }} />
                        ))}
                      </span>
                    </div>
                  );
                })}
              </div>
              {upcomingDays.length === 0 && (
                <p className="border-t border-[var(--line-2)] px-[18px] py-5 text-[13px] text-[var(--muted-ink)]">
                  {tr("Nenhuma publicação nos próximos 7 dias.", "No posts in the next 7 days.")}
                </p>
              )}
              {upcomingDays.map(({ day, posts }) => (
                <div key={day.toISOString()}>
                  <div className={styles.dayLabel}>{dayLabel(day)}</div>
                  {posts.slice(0, 4).map((post) => {
                    const client = clientsById.get(post.clientId);
                    if (!client) return null;
                    return (
                      <Link key={post.id} href={postHref(client.slug, client.version, post.id)} className={styles.miniRow}>
                        <time>{clockTime(post.scheduledAt, locale)}</time>
                        <PostThumb url={post.cover} size={32} radius={7} />
                        <div className="a-grow">
                          <div className="a-t1 a-trunc text-[13px]">{post.title || tr("Sem título", "Untitled")}</div>
                          <div className="a-t2">
                            <ClientAvatar name={client.name} seed={client.slug} size={14} />
                            <span className="a-trunc">{client.name}</span>
                          </div>
                        </div>
                        <StatusIcon state={post.state} locale={locale} />
                      </Link>
                    );
                  })}
                  {posts.length > 4 && (
                    <Link href="/dashboard/calendar" className={cn(styles.miniRow, "text-[12.5px] font-semibold text-[var(--muted-ink)]")}>
                      +{posts.length - 4} {tr("neste dia", "on this day")}
                    </Link>
                  )}
                </div>
              ))}
            </section>

            {data.activity.length > 0 && (
              <section className={cn("a-card", styles.lastRadius)}>
                <div className="a-card-head">
                  <h2 className="a-h2">{tr("Atividade", "Activity")}</h2>
                </div>
                {data.activity.map((event) => {
                  const meta = ACTIVITY_META[event.type] ?? ACTIVITY_META.submitted_for_review;
                  const client = data.clients.find((item) => item.slug === event.clientSlug);
                  const title = event.postTitle || tr("Sem título", "Untitled");
                  const actor = event.actor.split(" ").slice(0, 2).join(" ");
                  const text =
                    event.type === "approved" ? (
                      <>
                        <b>{actor}</b> {tr("aprovou", "approved")} <b>{title}</b>
                      </>
                    ) : event.type === "changes_requested" ? (
                      <>
                        <b>{actor}</b> {tr("pediu ajustes em", "requested changes on")} <b>{title}</b>
                      </>
                    ) : event.type === "approval_invalidated" ? (
                      <>
                        <b>{title}</b> {tr("voltou para aprovação depois de uma mudança", "went back for approval after a change")}
                      </>
                    ) : (
                      <>
                        <b>{actor}</b> {tr("enviou", "sent")} <b>{title}</b> {tr("para o cliente", "to the client")}
                      </>
                    );
                  const row = (
                    <>
                      <span className={styles.feedAv}>
                        <UserAvatar name={event.actor} seed={event.actor} size={28} />
                        <span className={styles.bd} style={{ background: meta.color }}>
                          <meta.icon size={9} strokeWidth={3} />
                        </span>
                      </span>
                      <div className="min-w-0">
                        <p>{text}</p>
                        <small>
                          {event.clientName} · {ago(event.createdAt)}
                        </small>
                      </div>
                    </>
                  );
                  return client ? (
                    <Link key={event.id} href={postHref(client.slug, client.version, event.postId)} className={styles.feedRow}>
                      {row}
                    </Link>
                  ) : (
                    <div key={event.id} className={styles.feedRow}>
                      {row}
                    </div>
                  );
                })}
              </section>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

/** Com um cliente só, o botão vai direto; com vários, pergunta em qual. */
function ClientPicker({
  clients,
  label,
  href,
  children,
}: {
  clients: OverviewClient[];
  label: string;
  href: (client: OverviewClient) => string;
  children: React.ReactElement<{ className?: string; children?: React.ReactNode }>;
}) {
  if (clients.length === 1) {
    return (
      <Link href={href(clients[0])} className={children.props.className}>
        {children.props.children}
      </Link>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={children.props.className}>
          {children.props.children}
          <ChevronDown size={14} className="-mr-1 opacity-70" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[60vh] w-64">
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        {clients.map((client) => (
          <DropdownMenuItem key={client.id} asChild>
            <Link href={href(client)}>
              <ClientAvatar name={client.name} seed={client.slug} size={20} />
              <span className="a-trunc">{client.name}</span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
