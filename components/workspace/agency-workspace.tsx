"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, ArrowRight, ArrowRightLeft, Calendar, CalendarDays, Check, ChevronLeft, ChevronRight, Copy, Ellipsis, Eye,
  GitCommitHorizontal, Link2, Loader2, MessageCircle, MessageSquareWarning, Pencil, Plus, RotateCcw, Send, Share2, Trash2, Upload,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ApprovalActivity } from "@/components/approval-activity";
import { CommentComposer, CommentThread, collectThreadPins } from "@/components/comment-thread";
import { PostHandoffDialog } from "@/components/post-handoff-dialog";
import type { Post } from "@/components/post-slide";
import { ClientAvatar, UserAvatar } from "@/components/v2/avatars";
import { ChannelGlyph } from "@/components/v2/channel";
import { StatusChip, postState } from "@/components/v2/status";
import { useTr } from "@/components/v2/use-tr";
import { hasCopyForApproval } from "@/lib/approval-rules";
import { dateKey, shortDate, shortDateTime, timeAgo } from "@/lib/format-dates";
import { nextProductionStage } from "@/lib/post-state";
import { clientHref } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { ArtCanvas, type ArtCanvasHandle } from "./art-canvas";
import { JumpCalendar } from "./jump-calendar";
import { PostFields, captionCount, draftFromPost, draftScheduledAt, type PostDraft } from "./post-fields";
import type { CalendarData } from "./use-calendar-data";
import s from "./workspace.module.css";

interface AgencyWorkspaceProps {
  data: CalendarData;
  clientSlug: string;
  versionId: string;
  post: Post;
  onOpenPost: (postId: string) => void;
  onNewPost: (dateKey: string) => void;
}

/** Área de trabalho de uma publicação: a arte à esquerda, tudo sobre ela à direita. */
export function AgencyWorkspace({ data, clientSlug, versionId, post, onOpenPost, onNewPost }: AgencyWorkspaceProps) {
  const { tr, locale } = useTr();
  const router = useRouter();
  const canvas = useRef<ArtCanvasHandle>(null);
  const composerHost = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<PostDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [tab, setTab] = useState<"comments" | "history">("comments");
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  const posts = data.posts;
  const index = posts.findIndex((item) => item.id === post.id);
  const previous = index > 0 ? posts[index - 1] : null;
  const next = index >= 0 && index < posts.length - 1 ? posts[index + 1] : null;
  const state = postState(post);
  const editing = draft !== null;
  const back = clientHref(clientSlug);
  const title = post.title?.trim() || tr("Sem título", "Untitled");
  const canDecide = data.canManage;

  useEffect(() => {
    setDraft(null);
    setTab("comments");
    setNow(new Date());
  }, [post.id]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const threadPins = useMemo(() => collectThreadPins(post, locale), [post, locale]);
  const openClientPins = threadPins.filter((item) => item.pin.author === "client" && !item.pin.resolved).length;
  const activity = post.activity ?? [];
  const lastRequest = [...activity].reverse().find((event) => event.type === "changes_requested");
  const lastApproval = [...activity].reverse().find((event) => event.type === "approved");
  const versionSinceRequest =
    lastRequest != null &&
    (post.attachments ?? []).some((attachment) => {
      const latest = attachment.versions[attachment.versions.length - 1];
      return latest && new Date(latest.createdAt).getTime() > new Date(lastRequest.createdAt).getTime();
    });

  const navigate = useCallback(
    (target: Post | null) => {
      if (target && !editing) onOpenPost(target.id);
    },
    [editing, onOpenPost]
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) return;
      if (document.querySelector('[role="dialog"], [role="menu"], [data-pin-form], [data-pin-popup]')) return;
      if (event.key === "ArrowLeft") navigate(previous);
      else if (event.key === "ArrowRight") navigate(next);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate, previous, next]);

  const advance = async () => {
    const stage = nextProductionStage(post.productionStage);
    if (!stage) return;
    setAdvancing(true);
    const ok = await data.updatePost(post.id, { productionStage: stage });
    setAdvancing(false);
    if (ok && stage === "ready_for_client") setToast(tr("Enviada para o cliente", "Sent to the client"));
  };

  const decide = async (status: "pending" | "approved" | "adjustments") => {
    const ok = await data.setStatus(post.id, status);
    if (!ok) return;
    setToast(
      status === "pending"
        ? tr("Reenviada para o cliente", "Sent back to the client")
        : status === "approved"
          ? tr("Marcada como aprovada", "Marked as approved")
          : tr("Marcada com ajustes pedidos", "Marked as changes requested")
    );
  };

  const save = async () => {
    if (!draft) return;
    const scheduledAt = draftScheduledAt(draft);
    if (!scheduledAt) {
      window.alert(tr("Confira o dia e a hora.", "Check the day and time."));
      return;
    }
    const original = draftFromPost(post);
    setSaving(true);
    const ok = await data.updatePost(post.id, {
      title: draft.title,
      channel: draft.channel,
      copyText: draft.copyText,
      ...(draft.date !== original.date || draft.time !== original.time ? { scheduledAt } : {}),
    });
    setSaving(false);
    if (ok) setDraft(null);
  };

  const copyText = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setToast(message);
    } catch {
      window.prompt(tr("Copie o link:", "Copy the link:"), text);
    }
  };

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(post.copyText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // sem área de transferência disponível
    }
  };

  const remove = async () => {
    const neighbor = next ?? previous;
    const ok = await data.deletePost(post.id);
    if (!ok) return;
    setDeleteOpen(false);
    if (neighbor) onOpenPost(neighbor.id);
    else router.push(back);
  };

  const focusComposer = () => {
    setTab("comments");
    const field = composerHost.current?.querySelector("textarea");
    field?.scrollIntoView({ block: "center", behavior: "smooth" });
    field?.focus({ preventScroll: true });
  };

  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const postLink = `${origin}/c/${clientSlug}/${versionId}?post=${post.id}`;
  const clientLink = data.shareToken ? `${origin}/c/${clientSlug}/${versionId}?t=${data.shareToken}` : null;
  const previewHref = `/c/${clientSlug}/${versionId}?as=client&post=${post.id}`;

  /** A ação principal muda com a etapa: é sempre o próximo passo da publicação. */
  const primary = (size: "default" | "lg" = "default") => {
    if (state === "copy" || state === "design") {
      return (
        <Button size={size} onClick={advance} disabled={advancing} data-action="advance">
          {advancing && <Loader2 className="a-spin" />}
          {state === "copy" ? tr("Passar para o design", "Hand to design") : tr("Enviar para revisão", "Send for review")}
          {!advancing && <ArrowRight />}
        </Button>
      );
    }
    if (state === "review") {
      return (
        <Button size={size} variant="blue" onClick={advance} disabled={advancing} data-action="advance">
          {advancing ? <Loader2 className="a-spin" /> : <Send />}
          {tr("Enviar para o cliente", "Send to the client")}
        </Button>
      );
    }
    if (state === "adjust") {
      if (versionSinceRequest && canDecide) {
        return (
          <Button size={size} variant="blue" onClick={() => decide("pending")} data-action="resend">
            <Send />
            {tr("Reenviar ao cliente", "Send back to the client")}
          </Button>
        );
      }
      return (
        <Button size={size} onClick={() => canvas.current?.pickNewVersion()} data-action="new-version">
          <Upload />
          {tr("Subir nova versão", "Upload new version")}
        </Button>
      );
    }
    if (state === "client") {
      return (
        <Button size={size} variant="outline" asChild data-action="preview-client">
          <a href={previewHref} target="_blank" rel="noreferrer">
            <Eye />
            {tr("Ver como o cliente", "View as the client")}
          </a>
        </Button>
      );
    }
    return null;
  };

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="a-icon-btn lg bordered round" aria-label={tr("Mais ações", "More actions")} data-action="more">
          <Ellipsis size={17} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[248px]">
        <DropdownMenuItem className="cursor-pointer" onSelect={() => setDraft(draftFromPost(post))} data-action="menu-edit">
          <Pencil size={15} />
          {tr("Editar", "Edit")}
        </DropdownMenuItem>
        <DropdownMenuItem className="cursor-pointer md:hidden" onSelect={() => setHandoffOpen(true)}>
          <ArrowRightLeft size={15} />
          {tr("Passar adiante", "Hand off")}
        </DropdownMenuItem>
        <DropdownMenuItem className="cursor-pointer" onSelect={() => onNewPost(dateKey(post.scheduledAt))}>
          <Plus size={15} />
          {tr("Nova publicação neste dia", "New post on this day")}
        </DropdownMenuItem>
        <DropdownMenuItem className="cursor-pointer" onSelect={() => copyText(postLink, tr("Link copiado", "Link copied"))} data-action="copy-post-link">
          <Link2 size={15} />
          {tr("Copiar link da publicação", "Copy post link")}
        </DropdownMenuItem>
        {clientLink && (
          <DropdownMenuItem className="cursor-pointer" onSelect={() => copyText(clientLink, tr("Link do cliente copiado", "Client link copied"))} data-action="copy-client-link">
            <Share2 size={15} />
            {tr("Copiar link do cliente", "Copy client link")}
          </DropdownMenuItem>
        )}
        {state !== "client" && (
          <DropdownMenuItem className="cursor-pointer" asChild>
            <a href={previewHref} target="_blank" rel="noreferrer">
              <Eye size={15} />
              {tr("Ver como o cliente", "View as the client")}
            </a>
          </DropdownMenuItem>
        )}
        {canDecide && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{tr("Pelo cliente", "On the client's behalf")}</DropdownMenuLabel>
            {post.status !== "pending" && (
              <DropdownMenuItem className="cursor-pointer" onSelect={() => decide("pending")} data-status="pending">
                <RotateCcw size={15} />
                {tr("Reenviar ao cliente", "Send back to the client")}
              </DropdownMenuItem>
            )}
            {post.status !== "approved" && hasCopyForApproval(post.copyText) && (
              <DropdownMenuItem className="cursor-pointer" onSelect={() => decide("approved")} data-status="approved">
                <Check size={15} />
                {tr("Marcar como aprovada", "Mark as approved")}
              </DropdownMenuItem>
            )}
            {post.status !== "adjustments" && (
              <DropdownMenuItem className="cursor-pointer" onSelect={() => decide("adjustments")} data-status="adjustments">
                <MessageSquareWarning size={15} />
                {tr("Marcar ajustes pedidos", "Mark changes requested")}
              </DropdownMenuItem>
            )}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="a-menu-item danger cursor-pointer" onSelect={() => setDeleteOpen(true)} data-action="menu-delete">
          <Trash2 size={15} />
          {tr("Excluir publicação", "Delete post")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const assigneeName = post.assignee ? post.assignee.name || post.assignee.email : null;
  const mobilePrimary = primary("lg");

  return (
    <div className={s.pw} data-component="agency-workspace" data-post-id={post.id} data-state={state}>
      <header className={s.pbar}>
        <Link href={back} className="a-icon-btn" aria-label={tr("Voltar", "Back")}>
          <ArrowLeft size={18} />
        </Link>

        <div className={cn(s.where, s.desktopOnly)}>
          <ClientAvatar name={data.clientName} seed={clientSlug} size={22} />
          <Link href={back} className="a-trunc">{data.clientName}</Link>
          <ChevronRight size={13} />
          <b>{title}</b>
        </div>

        <div className={cn(s.mobileOnly, s.mobileTitle)}>
          <b>{title}</b>
          <button type="button" onClick={() => setJumpOpen(true)}>
            {shortDate(post.scheduledAt, locale)} · {index + 1} {tr("de", "of")} {posts.length}
          </button>
        </div>

        <span className={cn("a-grow", s.desktopOnly)} />
        <div className={cn(s.pager, s.desktopOnly)} data-section="pager">
          <button
            type="button"
            className={s.pagerBtn}
            onClick={() => navigate(previous)}
            disabled={!previous || editing}
            aria-label={tr("Publicação anterior", "Previous post")}
            data-action="prev-post"
          >
            <ChevronLeft size={16} />
          </button>
          <button type="button" className={s.pagerMid} onClick={() => setJumpOpen(true)} disabled={editing} data-action="open-calendar">
            <CalendarDays size={14} />
            <i className={cn("not-italic", s.pagerDate)}>{shortDate(post.scheduledAt, locale)}</i>
            <span>
              <i className={cn("not-italic", s.pagerDate)}>· </i>
              {index + 1} {tr("de", "of")} {posts.length}
            </span>
          </button>
          <button
            type="button"
            className={s.pagerBtn}
            onClick={() => navigate(next)}
            disabled={!next || editing}
            aria-label={tr("Próxima publicação", "Next post")}
            data-action="next-post"
          >
            <ChevronRight size={16} />
          </button>
        </div>
        <span className={cn("a-grow", s.desktopOnly)} />

        {editing ? (
          <div className={s.barActions}>
            <Button variant="ghost" onClick={() => setDraft(null)} disabled={saving}>
              {tr("Cancelar", "Cancel")}
            </Button>
            <Button onClick={save} disabled={saving} data-action="save-post">
              {saving && <Loader2 className="a-spin" />}
              {tr("Salvar", "Save")}
            </Button>
          </div>
        ) : (
          <div className={s.barActions}>
            <Button variant="outline" className={s.desktopOnly} onClick={() => setHandoffOpen(true)} data-action="handoff">
              <ArrowRightLeft />
              {tr("Passar adiante", "Hand off")}
            </Button>
            {state === "ok" ? (
              <span className={cn("a-stamp", s.desktopOnly)}>
                <Check size={14} strokeWidth={3} />
                {tr("Aprovada", "Approved")}
              </span>
            ) : (
              <span className={cn("contents", s.desktopOnly)}>{primary()}</span>
            )}
            {menu}
          </div>
        )}
      </header>

      <div className={s.pbody}>
        <ArtCanvas
          key={post.id}
          ref={canvas}
          post={post}
          editable
          canAnnotate={!editing}
          author="agency"
          data={data}
        />

        <aside className={s.side}>
          {editing && draft ? (
            <div className={s.sscroll}>
              <div className={s.form}>
                <PostFields draft={draft} onChange={setDraft} />
              </div>
            </div>
          ) : (
            <>
              <div className={s.sscroll}>
                <div className={s.sec}>
                  {state === "adjust" && (
                    <div className="a-banner mb-4" data-section="adjust-banner">
                      <UserAvatar name={lastRequest?.actorNameSnapshot ?? data.clientName} size={28} />
                      <div className="min-w-0">
                        <b>
                          {lastRequest
                            ? tr(`${lastRequest.actorNameSnapshot.split(" ")[0]} pediu ajustes`, `${lastRequest.actorNameSnapshot.split(" ")[0]} requested changes`)
                            : tr("Ajustes pedidos", "Changes requested")}
                        </b>
                        <p className="whitespace-nowrap">
                          {[
                            openClientPins > 0
                              ? tr(`${openClientPins} ${openClientPins === 1 ? "pin" : "pins"} na arte`, `${openClientPins} ${openClientPins === 1 ? "pin" : "pins"} on the art`)
                              : null,
                            lastRequest && now ? timeAgo(lastRequest.createdAt, locale, now) : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </div>
                  )}
                  {state === "ok" && lastApproval && (
                    <div className="a-banner ok mb-4" data-section="approved-banner">
                      <UserAvatar name={lastApproval.actorNameSnapshot} size={28} />
                      <div className="min-w-0">
                        <b>{tr(`${lastApproval.actorNameSnapshot.split(" ")[0]} aprovou`, `${lastApproval.actorNameSnapshot.split(" ")[0]} approved`)}</b>
                        <p className="whitespace-nowrap">{shortDateTime(lastApproval.createdAt, locale)}</p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-2">
                    <h1 className={cn(s.ptitle, "a-grow", !post.title?.trim() && s.untitled)}>{title}</h1>
                    <button
                      type="button"
                      className="a-icon-btn sm mt-0.5"
                      onClick={() => setDraft(draftFromPost(post))}
                      aria-label={tr("Editar", "Edit")}
                      data-action="edit-post"
                    >
                      <Pencil size={14} />
                    </button>
                  </div>

                  <dl className={cn(s.props, s.desktopOnly)}>
                    <dt><Calendar size={15} />{tr("Sai em", "Goes out")}</dt>
                    <dd>
                      <button type="button" className={s.propBtn} onClick={() => setDraft(draftFromPost(post))}>
                        <span>{shortDateTime(post.scheduledAt, locale)}</span>
                      </button>
                    </dd>
                    <dt><Share2 size={15} />{tr("Canal", "Channel")}</dt>
                    <dd>
                      <button type="button" className={s.propBtn} onClick={() => setDraft(draftFromPost(post))}>
                        <ChannelGlyph channel={post.channel} size={20} withName />
                      </button>
                    </dd>
                    <dt><GitCommitHorizontal size={15} />{tr("Etapa", "Stage")}</dt>
                    <dd>
                      <button type="button" className={s.propBtn} onClick={() => setHandoffOpen(true)} data-action="open-handoff-stage">
                        <StatusChip state={state} locale={locale} />
                      </button>
                    </dd>
                    <dt><UserRound size={15} />{tr("Responsável", "Assignee")}</dt>
                    <dd>
                      <button type="button" className={s.propBtn} onClick={() => setHandoffOpen(true)} data-action="open-handoff-assignee">
                        {post.assignee ? (
                          <>
                            <UserAvatar name={assigneeName} seed={post.assignee.id} size={22} />
                            <span>{assigneeName}</span>
                          </>
                        ) : (
                          <span className="text-[var(--muted-ink)]">{tr("Ninguém", "No one")}</span>
                        )}
                      </button>
                    </dd>
                  </dl>

                  <div className={cn(s.mobileOnly, s.mprops)}>
                    <button type="button" className={s.mprop} onClick={() => setHandoffOpen(true)}>
                      <small>{tr("Etapa", "Stage")}</small>
                      <StatusChip state={state} locale={locale} />
                    </button>
                    <button type="button" className={s.mprop} onClick={() => setHandoffOpen(true)}>
                      <small>{tr("Responsável", "Assignee")}</small>
                      <span>
                        {post.assignee ? (
                          <>
                            <UserAvatar name={assigneeName} seed={post.assignee.id} size={22} />
                            {assigneeName}
                          </>
                        ) : (
                          tr("Ninguém", "No one")
                        )}
                      </span>
                    </button>
                    <button type="button" className={s.mprop} onClick={() => setDraft(draftFromPost(post))}>
                      <small>{tr("Sai em", "Goes out")}</small>
                      <span>{shortDateTime(post.scheduledAt, locale)}</span>
                    </button>
                    <button type="button" className={s.mprop} onClick={() => setDraft(draftFromPost(post))}>
                      <small>{tr("Canal", "Channel")}</small>
                      <ChannelGlyph channel={post.channel} size={20} withName />
                    </button>
                  </div>

                  {post.handoffNote && (
                    <div className={s.note} data-section="handoff-note">
                      <b>{post.assignedBy?.name ? tr(`Recado de ${post.assignedBy.name.split(" ")[0]}`, `Note from ${post.assignedBy.name.split(" ")[0]}`) : tr("Recado", "Note")}</b>
                      {post.handoffNote}
                    </div>
                  )}
                </div>

                <div className={s.sec} data-section="caption">
                  <div className={s.legendHead}>
                    <h2>{tr("Legenda", "Caption")}</h2>
                    {post.copyText.trim() && <span>{captionCount(post.copyText)}</span>}
                    <span className="a-grow" />
                    {post.copyText.trim() ? (
                      <Button variant="ghost" size="sm" className="-mr-1.5" onClick={copyCaption} data-action="copy-caption">
                        {copied ? <Check /> : <Copy />}
                        {copied ? tr("Copiada", "Copied") : tr("Copiar", "Copy")}
                      </Button>
                    ) : (
                      <Button variant="ghost" size="sm" className="-mr-1.5" onClick={() => setDraft(draftFromPost(post))} data-action="write-caption">
                        <Pencil />
                        {tr("Escrever", "Write")}
                      </Button>
                    )}
                  </div>
                  {post.copyText.trim() ? (
                    <p className={s.cap}>{post.copyText}</p>
                  ) : (
                    <p className={s.capEmpty}>{tr("Ainda sem legenda", "No caption yet")}</p>
                  )}
                </div>

                <div className={s.ctabs} role="tablist">
                  <button type="button" role="tab" aria-selected={tab === "comments"} className="a-tab" onClick={() => setTab("comments")}>
                    {tr("Comentários", "Comments")}
                    {post.comments.length + threadPins.length > 0 && <span className="n">{post.comments.length + threadPins.length}</span>}
                  </button>
                  <button type="button" role="tab" aria-selected={tab === "history"} className="a-tab" onClick={() => setTab("history")} data-action="tab-history">
                    {tr("Histórico", "History")}
                  </button>
                </div>
                {tab === "comments" ? (
                  <CommentThread
                    comments={post.comments}
                    pins={threadPins}
                    viewer="agency"
                    clientName={data.clientName}
                    onOpenPin={(item) => canvas.current?.openSlide(item.attachmentIndex, item.slideIndex)}
                  />
                ) : (
                  <ApprovalActivity events={activity} legacyApproval={post.legacyApproval} />
                )}
              </div>
              <div ref={composerHost}>
                <CommentComposer onSubmit={(text) => data.addComment(post.id, text)} />
              </div>
            </>
          )}
        </aside>
      </div>

      {!editing && (
        <div className={cn(s.mobileBar, !mobilePrimary && s.single)}>
          <Button variant="outline" size="lg" onClick={focusComposer}>
            <MessageCircle />
            {tr("Comentar", "Comment")}
          </Button>
          {mobilePrimary}
        </div>
      )}

      <PostHandoffDialog
        open={handoffOpen}
        onOpenChange={setHandoffOpen}
        postId={post.id}
        initialStage={nextProductionStage(post.productionStage) ?? post.productionStage ?? "draft_copy"}
        initialAssigneeId={post.assigneeId ?? null}
        members={data.teamMembers}
        load={data.teamLoad}
        onSuccess={() => {
          void data.refresh();
          setToast(tr("Passada adiante", "Handed off"));
        }}
      />

      <JumpCalendar
        open={jumpOpen}
        onOpenChange={setJumpOpen}
        posts={posts}
        currentPostId={post.id}
        stateOf={postState}
        onSelect={onOpenPost}
        onNew={onNewPost}
      />

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-[400px]" data-component="delete-dialog">
          <DialogTitle>{tr("Excluir esta publicação?", "Delete this post?")}</DialogTitle>
          <DialogDescription>
            {tr(
              `“${title}” sai do calendário com a arte, os comentários e o histórico.`,
              `“${title}” leaves the calendar with its art, comments and history.`
            )}
          </DialogDescription>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>{tr("Cancelar", "Cancel")}</Button>
            <Button variant="destructive" onClick={remove} data-action="confirm-delete">
              <Trash2 />
              {tr("Excluir", "Delete")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {toast && (
        <div className="a-toast" role="status">
          <Check size={16} strokeWidth={2.6} />
          {toast}
        </div>
      )}
    </div>
  );
}
