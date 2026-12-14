"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Calendar, CalendarDays, Check, CircleCheck, Eye, GalleryHorizontal, Hand, ImageIcon, Inbox, Loader2, MapPin,
  MessageSquareWarning, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CommentComposer, CommentThread, collectThreadPins } from "@/components/comment-thread";
import type { Post } from "@/components/post-slide";
import { SlideMediaThumb } from "@/components/slide-media-preview";
import { ClientAvatar, UserAvatar } from "@/components/v2/avatars";
import { ChannelGlyph } from "@/components/v2/channel";
import { MonthCalendar, pickCalendarMonth, type CalendarEntry } from "@/components/v2/month-calendar";
import { PostThumb, postCoverUrl } from "@/components/v2/post-thumb";
import { StatusChip, postStateColor, type PostState } from "@/components/v2/status";
import { useTr } from "@/components/v2/use-tr";
import { ArtCanvas, type ArtCanvasHandle } from "@/components/workspace/art-canvas";
import type { CalendarData } from "@/components/workspace/use-calendar-data";
import w from "@/components/workspace/workspace.module.css";
import { approvalBlocker, isReadyForApproval } from "@/lib/approval-rules";
import { resolveVersionSlides } from "@/lib/attachment-slides";
import { shortDate, shortDateTime } from "@/lib/format-dates";
import { cn } from "@/lib/utils";
import s from "./review.module.css";

export type ReviewView = "review" | "done" | "calendar";

interface ClientReviewProps {
  data: CalendarData;
  clientSlug: string;
  post: Post | null;
  view: ReviewView | null;
  /** A agência vendo o que o cliente vê: nada pode ser decidido daqui. */
  preview: boolean;
  /** Para onde a agência volta ao sair da prévia. */
  exitHref?: string;
  hrefFor: (postId: string) => string;
  onOpenPost: (postId: string | null, mode?: "push" | "replace") => void;
  onView: (view: ReviewView | null) => void;
}

/** Para o cliente só existem três estados: falta revisar, pediu ajuste, aprovou. */
export function reviewState(post: Pick<Post, "status">): PostState {
  return post.status === "approved" ? "ok" : post.status === "adjustments" ? "adjust" : "client";
}

const slideCount = (post: Post) => {
  const first = post.attachments?.[0];
  const version = first?.versions[first.versions.length - 1];
  return version ? resolveVersionSlides(version).length : 0;
};

function Cover({ post }: { post: Post }) {
  const url = postCoverUrl(post);
  return url ? <SlideMediaThumb url={url} /> : <ImageIcon size={26} strokeWidth={1.6} />;
}

export function ClientReview({ data, clientSlug, post, view, preview, exitHref, hrefFor, onOpenPost, onView }: ClientReviewProps) {
  const { tr, locale } = useTr();
  const canvas = useRef<ArtCanvasHandle>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<"approve" | "adjust" | null>(null);
  const [annotateSignal, setAnnotateSignal] = useState(0);
  const [viewingLatest, setViewingLatest] = useState(true);
  const [coarse, setCoarse] = useState(false);
  const [month, setMonth] = useState<string | null>(null);

  const posts = data.posts;
  // Só entra na fila o que o cliente pode decidir: pendente, com copy e arte.
  // O resto fica no calendário como "em produção" e não conta como pendência.
  const pending = useMemo(() => posts.filter((item) => item.status === "pending" && isReadyForApproval(item)), [posts]);
  const inProduction = useMemo(() => posts.filter((item) => item.status === "pending" && !isReadyForApproval(item)), [posts]);
  const tracked = useMemo(() => posts.filter((item) => item.status !== "pending" || isReadyForApproval(item)), [posts]);
  const reviewed = useMemo(
    () => posts.filter((item) => item.status !== "pending").sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt)),
    [posts]
  );
  const approvedCount = posts.filter((item) => item.status === "approved").length;
  const adjustCount = posts.filter((item) => item.status === "adjustments").length;
  const permissions = preview ? { canComment: false, canPin: false, canApprove: false } : data.permissions;
  const firstName = data.reviewerName?.trim().split(/\s+/)[0] ?? null;

  useEffect(() => {
    setCoarse(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  useEffect(() => {
    setDraft("");
    setViewingLatest(true);
    setBusy(null);
  }, [post?.id]);

  const threadPins = useMemo(() => (post ? collectThreadPins(post, locale) : []), [post, locale]);
  const newAdjustments = useMemo(() => {
    if (!post) return 0;
    const decisions = (post.activity ?? []).filter((event) => event.type === "changes_requested" || event.type === "approved");
    const since = decisions.length > 0 ? new Date(decisions[decisions.length - 1].createdAt).getTime() : 0;
    return threadPins.filter((item) => item.pin.author === "client" && !item.pin.resolved && new Date(item.pin.createdAt).getTime() > since).length;
  }, [post, threadPins]);

  const bar = (
    <header className={s.cvbar} data-section="review-bar">
      <div className={s.who}>
        {post && (
          <button type="button" className="a-icon-btn -ml-2" onClick={() => onOpenPost(null, "push")} aria-label={tr("Voltar", "Back")} data-action="back-to-overview">
            <ArrowLeft size={18} />
          </button>
        )}
        <ClientAvatar name={data.clientName} seed={clientSlug} size={32} />
        <div>
          <b>{data.clientName}</b>
          {data.agencyName && <small>{tr(`por ${data.agencyName}`, `by ${data.agencyName}`)}</small>}
        </div>
      </div>
      <div className={s.prog} data-section="progress">
        <span className={s.bars} aria-hidden="true" style={{ "--seg": `${Math.max(3, Math.min(18, Math.floor(252 / Math.max(tracked.length, 1)) - 3))}px` } as React.CSSProperties}>
          {tracked.map((item) => (
            <i
              key={item.id}
              className={cn(item.status === "approved" && s.g, item.status === "adjustments" && s.c, item.status === "pending" && item.id === post?.id && s.now)}
            />
          ))}
        </span>
        <span>
          {reviewed.length} {tr("de", "of")} {tracked.length} {tr(reviewed.length === 1 ? "revisada" : "revisadas", "reviewed")}
        </span>
      </div>
      <div className={s.by}>
        {preview ? (
          <>
            <span className={s.preview}>
              <Eye size={14} />
              {tr("Prévia do cliente", "Client preview")}
            </span>
            {exitHref && (
              <a href={exitHref} className="a-icon-btn bordered" aria-label={tr("Sair da prévia", "Leave preview")} data-action="exit-preview">
                <X size={16} />
              </a>
            )}
          </>
        ) : (
          <>
            {data.agencyName && (
              <span className={s.sent}>
                {tr("enviado por", "sent by")} <b>{data.agencyName}</b>
              </span>
            )}
            {data.agencyName && data.reviewerName && <span className={s.vr} />}
            {data.reviewerName && (
              <span className={s.me}>
                <UserAvatar name={data.reviewerName} size={28} />
                {data.reviewerName}
              </span>
            )}
          </>
        )}
      </div>
    </header>
  );

  /* ---------- Uma publicação ---------- */
  if (post) {
    const state = reviewState(post);
    const blocker = approvalBlocker(post);
    const approvalAvailable = blocker === null;
    const waitingLabel =
      blocker === "copy"
        ? tr("Aguardando legenda", "Waiting for caption")
        : tr("Aguardando arte", "Waiting for art");
    const pendingIndex = pending.findIndex((item) => item.id === post.id);
    const others = pending.filter((item) => item.id !== post.id);
    const nextPending = () => {
      if (others.length === 0) return null;
      const after = others.find((item) => item.scheduledAt.localeCompare(post.scheduledAt) > 0 || (item.scheduledAt === post.scheduledAt && item.id > post.id));
      return after ?? others[0];
    };
    const advance = () => {
      const target = nextPending();
      onOpenPost(target ? target.id : null, "replace");
    };
    const toSend = newAdjustments + (draft.trim() ? 1 : 0);
    const latestVersion = Math.max(1, ...(post.attachments ?? []).map((attachment) => attachment.versions.length));
    const lastDecision = [...(post.activity ?? [])].reverse().find((event) => event.type === (state === "ok" ? "approved" : "changes_requested"));

    const approve = async () => {
      setBusy("approve");
      const ok = await data.setStatus(post.id, "approved");
      setBusy(null);
      if (ok) advance();
    };

    const requestChanges = async () => {
      if (toSend === 0) {
        if (permissions.canPin && canvas.current?.hasImage()) {
          canvas.current.showSingle();
          setAnnotateSignal((value) => value + 1);
          document.querySelector('[data-section="art"]')?.scrollIntoView({ block: "center", behavior: "smooth" });
        } else {
          const field = Array.from(document.querySelectorAll<HTMLTextAreaElement>('[data-component="client-review"] textarea')).find(
            (element) => element.offsetParent !== null
          );
          field?.scrollIntoView({ block: "center", behavior: "smooth" });
          field?.focus({ preventScroll: true });
        }
        return;
      }
      setBusy("adjust");
      if (draft.trim()) {
        const sent = await data.addComment(post.id, draft.trim());
        if (!sent) {
          setBusy(null);
          return;
        }
        setDraft("");
      }
      const ok = post.status === "adjustments" ? true : await data.setStatus(post.id, "adjustments");
      setBusy(null);
      if (ok) advance();
    };

    const composer = permissions.canComment ? (
      <CommentComposer
        bare
        value={draft}
        onChange={setDraft}
        onSubmit={(text) => data.addComment(post.id, text)}
        placeholder={tr("Escreva um comentário…", "Write a comment…")}
      />
    ) : null;

    return (
      <div className={s.pw} data-component="client-review" data-post-id={post.id} data-status={post.status}>
        {bar}
        <div className={s.pbody}>
          <ArtCanvas
            key={post.id}
            ref={canvas}
            post={post}
            editable={false}
            canAnnotate={permissions.canPin && viewingLatest}
            author="client"
            data={data}
            onViewedPackageChange={setViewingLatest}
            annotateSignal={annotateSignal}
            defaultAnnotate={coarse && permissions.canPin}
          />

          <aside className={w.side}>
            <div className={w.sscroll}>
              <div className={w.sec}>
                <div className={s.meta}>
                  <span className="a-chip a-c-line plain">
                    <Calendar size={13} />
                    {shortDateTime(post.scheduledAt, locale)}
                  </span>
                  <ChannelGlyph channel={post.channel} size={22} />
                  <span className="a-grow" />
                  {state !== "client" ? <StatusChip state={state} locale={locale} /> : <span className={s.ver}>{tr(`versão ${latestVersion}`, `version ${latestVersion}`)}</span>}
                </div>
                <h1 className={s.ptitle}>{post.title?.trim() || tr("Sem título", "Untitled")}</h1>
              </div>
              <div className={w.sec} data-section="caption">
                <div className="a-eyebrow mb-2">{tr("Legenda", "Caption")}</div>
                {post.copyText.trim() ? (
                  <p className={w.cap}>{post.copyText}</p>
                ) : (
                  <p className={w.capEmpty}>{tr("A legenda ainda não chegou", "The caption hasn't arrived yet")}</p>
                )}
              </div>
              <CommentThread
                comments={post.comments}
                pins={threadPins}
                viewer="client"
                viewerName={data.reviewerName}
                agencyName={data.agencyName}
                clientName={data.clientName}
                onOpenPin={(item) => canvas.current?.openSlide(item.attachmentIndex, item.slideIndex)}
              />
              {composer && (
                <div className="px-4 pb-5 md:hidden">
                  {composer}
                </div>
              )}
            </div>

            <div className={s.decide} data-section="decide">
              {composer && (
                <div className="max-md:hidden">
                  {composer}
                </div>
              )}
              {state !== "client" && (
                <div className={cn(s.decided, state === "adjust" && s.adjust)} data-section="decided">
                  {state === "ok" ? <Check size={16} strokeWidth={2.8} /> : <MessageSquareWarning size={16} />}
                  {state === "ok" ? tr("Aprovada", "Approved") : tr("Ajustes pedidos", "Changes requested")}
                  {lastDecision && (
                    <small>
                      {lastDecision.actorNameSnapshot === data.reviewerName ? tr("por você", "by you") : lastDecision.actorNameSnapshot} ·{" "}
                      {shortDateTime(lastDecision.createdAt, locale)}
                    </small>
                  )}
                </div>
              )}
              {!viewingLatest ? (
                <Button variant="outline" size="lg" onClick={() => canvas.current?.showCurrent()} data-action="show-current-version">
                  {tr("Ver versão atual", "See current version")}
                </Button>
              ) : permissions.canApprove || preview ? (
                <div className={cn(s.two, state === "ok" && s.one)}>
                  <Button variant="outline" size="lg" onClick={requestChanges} disabled={preview || busy !== null} data-action="request-changes">
                    {busy === "adjust" ? <Loader2 className="a-spin" /> : <MapPin />}
                    {toSend > 0
                      ? tr(`Enviar ${toSend} ${toSend === 1 ? "ajuste" : "ajustes"}`, `Send ${toSend} ${toSend === 1 ? "change" : "changes"}`)
                      : tr("Pedir ajustes", "Request changes")}
                  </Button>
                  {state !== "ok" && (
                    <Button
                      variant="green"
                      size="lg"
                      onClick={approve}
                      disabled={preview || busy !== null || !approvalAvailable}
                      title={approvalAvailable ? undefined : waitingLabel}
                      data-action="approve"
                      data-blocker={blocker ?? undefined}
                    >
                      {busy === "approve" ? <Loader2 className="a-spin" /> : approvalAvailable ? <Check strokeWidth={2.6} /> : null}
                      {approvalAvailable ? tr("Aprovar", "Approve") : waitingLabel}
                    </Button>
                  )}
                </div>
              ) : permissions.canPin ? (
                <Button variant="outline" size="lg" onClick={requestChanges} data-action="mark-art">
                  <MapPin />
                  {tr("Marcar na arte", "Mark on the art")}
                </Button>
              ) : null}
              <div className={s.foot}>
                {pendingIndex >= 0 ? (
                  <span>
                    {pendingIndex + 1} {tr("de", "of")} {pending.length} {tr("para revisar", "to review")}
                  </span>
                ) : (
                  <span>{shortDate(post.scheduledAt, locale)}</span>
                )}
                {permissions.canPin && viewingLatest && (
                  <span className={s.tapHint}>
                    <Hand size={14} />
                    {tr("Toque na arte para marcar", "Tap the art to mark")}
                  </span>
                )}
                {others.length > 0 && (
                  <button type="button" onClick={advance} data-action="skip">
                    {pendingIndex >= 0 ? tr("Pular", "Skip") : tr("Próxima", "Next")}
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  /* ---------- Tudo revisado ---------- */
  if (reviewed.length > 0 && pending.length === 0 && view === null) {
    const stack = reviewed.filter((item) => postCoverUrl(item)).slice(0, 3);
    return (
      <div className={s.cv} data-component="client-review" data-view="finished">
        {bar}
        <div className={s.fin}>
          <div className={s.finstack}>
            {[s.finA, s.finB, s.finC].map((position, index) => (
              <span key={position} className={cn(s.fcard, position)}>
                {stack[index] ? <Cover post={stack[index]} /> : <ImageIcon size={26} strokeWidth={1.6} />}
              </span>
            ))}
            <span className={s.bigstamp}>
              <Check size={20} strokeWidth={3} />
              {tr("Revisado", "Reviewed")}
            </span>
          </div>
          <h1>{firstName ? tr(`Tudo revisado. Obrigado, ${firstName}.`, `All reviewed. Thank you, ${firstName}.`) : tr("Tudo revisado. Obrigado.", "All reviewed. Thank you.")}</h1>
          {data.agencyName && <p>{tr(`A ${data.agencyName} já foi avisada.`, `${data.agencyName} has been notified.`)}</p>}
          <div className={s.sum}>
            <div>
              <b className="text-[var(--green-ink)]">{approvedCount}</b>
              {tr(approvedCount === 1 ? "aprovada" : "aprovadas", "approved")}
            </div>
            {adjustCount > 0 && (
              <div>
                <b className="text-[var(--coral-ink)]">{adjustCount}</b>
                {tr(adjustCount === 1 ? "com ajuste pedido" : "com ajustes pedidos", adjustCount === 1 ? "with changes requested" : "with changes requested")}
              </div>
            )}
          </div>
          <Button variant="outline" size="lg" onClick={() => onView("calendar")} data-action="view-calendar">
            <CalendarDays />
            {tr("Ver o calendário", "See the calendar")}
          </Button>
        </div>
      </div>
    );
  }

  /* ---------- Início ---------- */
  const tab: ReviewView = view ?? "review";
  const entries: CalendarEntry[] = posts.map((item) => ({
    id: item.id,
    title: item.title?.trim() ?? "",
    channel: item.channel,
    scheduledAt: item.scheduledAt,
    // Em produção aparece em roxo, separado do que espera decisão do cliente.
    state: item.status === "pending" && !isReadyForApproval(item) ? "design" : reviewState(item),
    cover: postCoverUrl(item),
    href: hrefFor(item.id),
  }));
  const shownMonth = month ?? pickCalendarMonth(entries);
  const doneRows = tab === "done" ? reviewed : reviewed.slice(0, 3);

  const doneList = (
    <>
      {doneRows.map((item) => {
        const state = reviewState(item);
        const decision = [...(item.activity ?? [])].reverse().find((event) => event.type === (state === "ok" ? "approved" : "changes_requested"));
        return (
          <button key={item.id} type="button" className={s.doneRow} onClick={() => onOpenPost(item.id, "push")} data-post-id={item.id}>
            <PostThumb url={postCoverUrl(item)} size={40} radius={8} />
            <div className="a-grow min-w-0">
              <div className="a-t1 a-trunc">{item.title?.trim() || tr("Sem título", "Untitled")}</div>
              <div className="a-t2">{shortDate(item.scheduledAt, locale)}</div>
            </div>
            {decision && (
              <span className={s.when}>
                {decision.actorNameSnapshot === data.reviewerName ? tr("Você", "You") : decision.actorNameSnapshot.split(" ")[0]}{" "}
                {state === "ok" ? tr("aprovou", "approved") : tr("pediu ajustes", "requested changes")} · {shortDateTime(decision.createdAt, locale)}
              </span>
            )}
            <StatusChip state={state} locale={locale} />
          </button>
        );
      })}
    </>
  );

  return (
    <div className={s.cv} data-component="client-review" data-view={tab}>
      {bar}
      <main className={s.main}>
        {tab === "review" && (
          <div className={s.head}>
            <div>
              {firstName && <div className="a-eyebrow">{tr(`Olá, ${firstName}`, `Hi, ${firstName}`)}</div>}
              <h1 className={s.hxl}>
                {posts.length === 0
                  ? tr("Nenhuma publicação por aqui ainda.", "No posts here yet.")
                  : pending.length === 0
                    ? tr("Nada para revisar ainda.", "Nothing to review yet.")
                  : permissions.canApprove || preview
                    ? tr(
                        pending.length === 1 ? "1 publicação espera pela sua aprovação." : `${pending.length} publicações esperam pela sua aprovação.`,
                        pending.length === 1 ? "1 post is waiting for your approval." : `${pending.length} posts are waiting for your approval.`
                      )
                    : tr(
                        pending.length === 1 ? "1 publicação para revisar." : `${pending.length} publicações para revisar.`,
                        pending.length === 1 ? "1 post to review." : `${pending.length} posts to review.`
                      )}
              </h1>
              {inProduction.length > 0 && (
                <p className="a-t2 mt-3" data-section="in-production-note">
                  {tr(
                    inProduction.length === 1
                      ? "1 publicação ainda está em produção e aparece no calendário."
                      : `${inProduction.length} publicações ainda estão em produção e aparecem no calendário.`,
                    inProduction.length === 1
                      ? "1 post is still in production and shows in the calendar."
                      : `${inProduction.length} posts are still in production and show in the calendar.`
                  )}
                </p>
              )}
            </div>
            {pending.length > 0 && (
              <Button size="xl" onClick={() => onOpenPost(pending[0].id, "push")} data-action="start-review">
                {tr("Começar a revisar", "Start reviewing")}
                <ArrowRight />
              </Button>
            )}
          </div>
        )}

        {posts.length > 0 && (
          <div className={s.tabs} role="tablist">
            {(
              [
                ["review", tr("Para revisar", "To review"), Inbox, pending.length],
                ["done", tr("Revisadas", "Reviewed"), CircleCheck, reviewed.length],
                ["calendar", tr("Calendário", "Calendar"), CalendarDays, null],
              ] as const
            ).map(([key, label, Icon, count]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className="a-tab"
                onClick={() => onView(key === "review" && pending.length > 0 ? null : key)}
                data-tab={key}
              >
                <Icon size={15} />
                {label}
                {count !== null && count > 0 && <span className="n">{count}</span>}
              </button>
            ))}
          </div>
        )}

        {tab === "review" && pending.length > 0 && (
          <div className={s.pgrid} data-section="pending-grid">
            {pending.map((item) => {
              const count = slideCount(item);
              return (
                <button key={item.id} type="button" className={s.pcard} onClick={() => onOpenPost(item.id, "push")} data-post-id={item.id}>
                  <span className={s.pcover}>
                    <Cover post={item} />
                    {count > 1 && (
                      <span className={s.cnt}>
                        <GalleryHorizontal size={12} />
                        {count}
                      </span>
                    )}
                  </span>
                  <span className={s.tx}>
                    <div>
                      <div className="a-t1 a-trunc">{item.title?.trim() || tr("Sem título", "Untitled")}</div>
                      <div className="a-t2 mt-0.5">{shortDate(item.scheduledAt, locale)}</div>
                    </div>
                    <ChannelGlyph channel={item.channel} size={20} />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {tab === "review" && pending.length === 0 && posts.length > 0 && (
          <div className="a-empty">
            <span className="a-empty-ic">
              <Check size={22} />
            </span>
            <b>{tr("Tudo revisado", "All reviewed")}</b>
          </div>
        )}

        {(tab === "done" || (tab === "review" && reviewed.length > 0)) && (
          <section className="a-card overflow-hidden" data-section="reviewed">
            {tab === "review" && (
              <div className="a-card-head">
                <h2>{tr("Últimas revisadas", "Latest reviewed")}</h2>
                <span className="a-grow" />
                {reviewed.length > 3 && (
                  <button type="button" className="a-link text-[12.5px]" onClick={() => onView("done")}>
                    {tr(`Ver as ${reviewed.length}`, `See all ${reviewed.length}`)}
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>
            )}
            {reviewed.length > 0 ? (
              doneList
            ) : (
              <div className="a-empty">
                <b>{tr("Nada revisado ainda", "Nothing reviewed yet")}</b>
              </div>
            )}
          </section>
        )}

        {tab === "calendar" && (
          <MonthCalendar
            entries={entries}
            month={shownMonth}
            onMonthChange={setMonth}
            showLegend={false}
            toolbar={
              <div className={cn(s.legend, "max-md:hidden")}>
                {(
                  [
                    ["client", tr("Para revisar", "To review")],
                    ["adjust", tr("Ajuste pedido", "Changes requested")],
                    ["ok", tr("Aprovada", "Approved")],
                    ["design", tr("Em produção", "In production")],
                  ] as const
                ).map(([state, label]) => (
                  <span key={state}>
                    <i style={{ background: postStateColor(state) }} />
                    {label}
                  </span>
                ))}
              </div>
            }
          />
        )}
      </main>
    </div>
  );
}
