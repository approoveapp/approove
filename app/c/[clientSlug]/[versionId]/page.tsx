"use client";

import { Suspense, useCallback, useEffect, useMemo } from "react";
import Link from "next/link";
import { useParams, usePathname, useSearchParams } from "next/navigation";
import { Clock, Link2Off, Loader2 } from "lucide-react";
import { ClientReview, type ReviewView } from "@/components/review/client-review";
import review from "@/components/review/review.module.css";
import { Wordmark } from "@/components/v2/wordmark";
import { useTr } from "@/components/v2/use-tr";
import { AgencyWorkspace } from "@/components/workspace/agency-workspace";
import { NewPost } from "@/components/workspace/new-post";
import { useCalendarData } from "@/components/workspace/use-calendar-data";
import type { Post } from "@/components/post-slide";
import { clientHref } from "@/lib/routes";

type Patch = Record<string, string | null>;

/** A publicação onde o trabalho continua: a próxima a sair, ou a última do calendário. */
function upcomingPost(posts: Post[]): Post | null {
  if (posts.length === 0) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return posts.find((post) => new Date(post.scheduledAt).getTime() >= today.getTime()) ?? posts[posts.length - 1];
}

function Workspace() {
  const { tr } = useTr();
  const params = useParams<{ clientSlug: string; versionId: string }>();
  const pathname = usePathname();
  const search = useSearchParams();
  const { clientSlug, versionId } = params;
  const token = search.get("t");
  const postId = search.get("post");
  const creating = search.get("new") === "1";
  const date = search.get("date");
  const asClient = search.get("as") === "client";
  const viewParam = search.get("view");
  const view: ReviewView | null = viewParam === "done" || viewParam === "calendar" || viewParam === "review" ? viewParam : null;

  const data = useCalendarData(clientSlug, versionId, token);

  /** O endereço é a fonte da verdade; trocar de publicação não recarrega a página. */
  const setQuery = useCallback(
    (patch: Patch, mode: "push" | "replace" = "replace") => {
      const next = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(patch)) {
        if (value === null) next.delete(key);
        else next.set(key, value);
      }
      const query = next.toString();
      const url = `${pathname}${query ? `?${query}` : ""}`;
      if (mode === "push") window.history.pushState(null, "", url);
      else window.history.replaceState(null, "", url);
    },
    [pathname]
  );

  const hrefFor = useCallback(
    (id: string) => {
      const next = new URLSearchParams();
      if (token) next.set("t", token);
      if (asClient) next.set("as", "client");
      next.set("post", id);
      return `${pathname}?${next.toString()}`;
    },
    [pathname, token, asClient]
  );

  const clientMode = !data.isAdmin || asClient;
  const selected = useMemo(() => data.posts.find((post) => post.id === postId) ?? null, [data.posts, postId]);
  const fallback = useMemo(() => upcomingPost(data.posts), [data.posts]);
  const agencyPost = selected ?? fallback;

  // Sem ?post= (ou com um que não existe mais), a agência cai na próxima publicação.
  useEffect(() => {
    if (data.loading || data.error || clientMode || creating) return;
    if (!selected && fallback) setQuery({ post: fallback.id });
  }, [data.loading, data.error, clientMode, creating, selected, fallback, setQuery]);

  // Link do cliente apontando para uma publicação que saiu do calendário.
  useEffect(() => {
    if (data.loading || data.error || !clientMode) return;
    if (postId && !selected) setQuery({ post: null });
  }, [data.loading, data.error, clientMode, postId, selected, setQuery]);

  if (data.loading) {
    return (
      <div className={review.state} data-state="loading">
        <Loader2 size={22} className="a-spin text-[var(--muted-ink)]" />
      </div>
    );
  }

  if (data.error) {
    const unavailable = data.errorCode === "WORKSPACE_UNAVAILABLE";
    return (
      <div className={review.state} data-state="error" data-code={data.errorCode ?? undefined}>
        <span className={review.mark}>
          <Wordmark size={20} />
        </span>
        <span className={review.ic}>{unavailable ? <Clock size={24} /> : <Link2Off size={24} />}</span>
        <h1>
          {unavailable
            ? tr("Este espaço está temporariamente indisponível.", "This workspace is temporarily unavailable.")
            : tr("Não deu para abrir este link.", "This link couldn't be opened.")}
        </h1>
        <p>{unavailable ? tr("Fale com a equipe responsável pelo conteúdo.", "Please contact the team responsible for this content.") : data.error}</p>
        {!token && (
          <Link href="/dashboard" className="a-btn a-btn-outline mt-2">
            {tr("Ir para o painel", "Go to the dashboard")}
          </Link>
        )}
      </div>
    );
  }

  if (clientMode) {
    return (
      <ClientReview
        data={data}
        clientSlug={clientSlug}
        post={selected}
        view={view}
        preview={data.isAdmin}
        exitHref={data.isAdmin ? (selected ? `${pathname}?post=${selected.id}` : clientHref(clientSlug)) : undefined}
        hrefFor={hrefFor}
        onOpenPost={(id, mode) => setQuery({ post: id, view: null }, mode)}
        onView={(next) => setQuery({ view: next, post: null })}
      />
    );
  }

  if (creating || !agencyPost) {
    return (
      <NewPost
        key={date ?? "new"}
        data={data}
        clientSlug={clientSlug}
        date={date}
        onCreated={(post) => setQuery({ new: null, date: null, post: post.id })}
      />
    );
  }

  return (
    <AgencyWorkspace
      data={data}
      clientSlug={clientSlug}
      versionId={versionId}
      post={agencyPost}
      onOpenPost={(id) => setQuery({ post: id, new: null, date: null })}
      onNewPost={(day) => setQuery({ new: "1", date: day, post: null }, "push")}
    />
  );
}

export default function CalendarWorkspacePage() {
  return (
    <Suspense>
      <Workspace />
    </Suspense>
  );
}
