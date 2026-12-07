"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Copy,
  Ellipsis,
  ExternalLink,
  Link2,
  List,
  Plus,
  RefreshCw,
  Settings2,
  Sparkles,
  TriangleAlert,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { ClientReviewersTab } from "@/components/client-reviewers-tab";
import { ClientInfoForm, type ClientInfo } from "@/components/clients/client-info-form";
import { ClientPostList } from "@/components/clients/client-post-list";
import { EmptyPlan } from "@/components/clients/empty-plan";
import { StateFilterChips } from "@/components/clients/state-filter-chips";
import { matchesFilter, type ClientPost, type StateFilter, type TeamMember } from "@/components/clients/types";
import { ImportFlow } from "@/components/import/import-flow";
import { AvatarStack, ClientAvatar } from "@/components/v2/avatars";
import { MonthCalendar, pickCalendarMonth, type CalendarEntry } from "@/components/v2/month-calendar";
import { postCoverUrl } from "@/components/v2/post-thumb";
import { useShell } from "@/components/v2/shell-context";
import { postState } from "@/components/v2/status";
import { useTr } from "@/components/v2/use-tr";
import { newPostHref, postHref } from "@/lib/routes";
import { cn } from "@/lib/utils";
import styles from "@/components/clients/clients.module.css";

interface VersionData {
  id: string;
  version: string;
  posts: ClientPost[];
  tokens: Array<{ token: string }>;
}

interface ClientDetail extends ClientInfo {
  versions: VersionData[];
}

type Tab = "calendar" | "posts" | "reviewers" | "info";
const TABS: Array<{ value: Tab; pt: string; en: string; icon: LucideIcon }> = [
  { value: "calendar", pt: "Calendário", en: "Calendar", icon: CalendarDays },
  { value: "posts", pt: "Lista", en: "List", icon: List },
  { value: "reviewers", pt: "Revisores", en: "Reviewers", icon: UsersRound },
  { value: "info", pt: "Dados", en: "Details", icon: Settings2 },
];
const isTab = (value: string | null): value is Tab => TABS.some((tab) => tab.value === value);

export default function ClientDetailPage() {
  const router = useRouter();
  const { tr } = useTr();
  const { aiImports } = useShell();
  const aiImport = aiImports !== null;
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = params.slug as string;
  const initialTab = searchParams.get("tab");
  const [tab, setTabState] = useState<Tab>(isTab(initialTab) ? initialTab : "calendar");

  const [client, setClient] = useState<ClientDetail | null>(null);
  const [reviewers, setReviewers] = useState<Array<{ name: string; email: string }>>([]);
  const [reviewerCount, setReviewerCount] = useState<number | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState<{ origin: string; host: string } | null>(null);

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [filter, setFilter] = useState<StateFilter>("all");
  const [month, setMonth] = useState<string | null>(null);
  const [aiImportOpen, setAiImportOpen] = useState(false);
  const [importFiles, setImportFiles] = useState<File[]>([]);
  const [importNotice, setImportNotice] = useState<number | null>(null);

  useEffect(() => setOrigin({ origin: window.location.origin, host: window.location.host }), []);

  const fetchClient = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch(`/api/clients/${slug}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoadError(typeof data.error === "string" ? data.error : tr("Cliente não encontrado ou sem permissão de acesso.", "Client not found or you don't have access."));
        return;
      }
      setClient(data.client);
      setReviewers(Array.isArray(data.reviewers) ? data.reviewers : []);
      setCanManage(data.canManage === true);
    } catch {
      setLoadError(tr("Erro ao carregar o cliente. Tente novamente.", "Unable to load the client. Please try again."));
    } finally {
      setLoading(false);
    }
  }, [slug, tr]);

  useEffect(() => {
    fetchClient();
    fetch("/api/team")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setTeamMembers(data?.members ?? []))
      .catch(() => undefined);
  }, [fetchClient]);

  const setTab = (next: Tab) => {
    setTabState(next);
    const query = new URLSearchParams(window.location.search);
    if (next === "calendar") query.delete("tab");
    else query.set("tab", next);
    query.delete("import");
    const text = query.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${text ? `?${text}` : ""}`);
  };

  const startImportWith = useCallback((files: File[]) => {
    setImportFiles(files);
    setAiImportOpen(true);
  }, []);

  // `?import=1` abre a importação assim que o cliente carrega.
  const wantsImport = searchParams.get("import") === "1";
  const loaded = client !== null;
  useEffect(() => {
    if (!wantsImport || !loaded) return;
    if (aiImport) startImportWith([]);
    const query = new URLSearchParams(window.location.search);
    query.delete("import");
    const text = query.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${text ? `?${text}` : ""}`);
  }, [wantsImport, loaded, aiImport, startImportWith]);

  const latestVersion = client?.versions[0];
  const posts = useMemo(() => latestVersion?.posts ?? [], [latestVersion]);
  const version = latestVersion?.version ?? "v1";
  const shareToken = latestVersion?.tokens[0]?.token;
  const sharePath = client && shareToken ? `/c/${client.slug}/${version}?t=${shareToken}` : null;
  const shareUrl = sharePath && origin ? `${origin.origin}${sharePath}` : null;

  const entries: CalendarEntry[] = useMemo(
    () =>
      client
        ? posts
            .filter((post) => matchesFilter(post, filter))
            .map((post) => ({
              id: post.id,
              title: post.title?.trim() ?? "",
              channel: post.channel,
              scheduledAt: post.scheduledAt,
              state: postState(post),
              cover: postCoverUrl(post),
              href: postHref(client.slug, version, post.id),
            }))
        : [],
    [client, posts, filter, version]
  );
  // O mês só é escolhido no navegador, no fuso de quem vê.
  useEffect(() => {
    if (loaded && month === null) setMonth(pickCalendarMonth(posts));
  }, [loaded, month, posts]);

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleGenerateToken = async () => {
    if (
      shareToken &&
      !window.confirm(
        tr(
          "Gerar um novo link desativa o link atual. Quem tem o link antigo perde o acesso. Continuar?",
          "Generating a new link disables the current one. Anyone with the old link loses access. Continue?"
        )
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/clients/${slug}/tokens`, { method: "POST" });
      if (res.ok) fetchClient();
    } catch (error) {
      console.error("Error generating token:", error);
    }
  };

  if (loading) {
    return (
      <main className="a-page wide" aria-busy="true">
        <div className="a-row gap-3.5">
          <Skeleton className="h-12 w-12 rounded-[14px]" />
          <div className="a-col gap-2">
            <Skeleton className="h-7 w-52" />
            <Skeleton className="h-4 w-36" />
          </div>
        </div>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-[420px] w-full rounded-[14px]" />
      </main>
    );
  }

  if (loadError || !client) {
    return (
      <main className="a-page">
        <section className="a-card a-empty">
          <span className="a-empty-ic">
            <TriangleAlert size={22} />
          </span>
          <b>{loadError ?? tr("Cliente não encontrado.", "Client not found.")}</b>
          <Button asChild variant="outline" className="mt-2">
            <Link href="/dashboard/clients">
              <ArrowLeft />
              {tr("Voltar para clientes", "Back to clients")}
            </Link>
          </Button>
        </section>
      </main>
    );
  }

  const createHref = (date?: string | null) => newPostHref(client.slug, version, date);
  const reviewerNames = reviewers.map((reviewer) => reviewer.name.trim().split(/\s+/)[0]);
  const reviewerLine =
    reviewerNames.length === 0
      ? null
      : reviewerNames.length === 1
        ? tr(`${reviewerNames[0]} revisa`, `${reviewerNames[0]} reviews`)
        : reviewerNames.length === 2
          ? tr(`${reviewerNames[0]} e ${reviewerNames[1]} revisam`, `${reviewerNames[0]} and ${reviewerNames[1]} review`)
          : tr(`${reviewerNames.length} revisores`, `${reviewerNames.length} reviewers`);
  const tabCount = reviewerCount ?? reviewers.length;

  return (
    <main className={cn("a-page", (tab === "calendar" || tab === "posts") && "wide")}>
      <div className={styles.head}>
        <div className={styles.who}>
          <ClientAvatar name={client.name} seed={client.slug} size={48} />
          <div className="min-w-0">
            <h1 className="a-h1 a-trunc">{client.name}</h1>
            <div className={cn("a-t2", styles.sub)}>
              <span>
                {posts.length === 0
                  ? tr("Nenhuma publicação", "No posts")
                  : posts.length === 1
                    ? tr("1 publicação", "1 post")
                    : tr(`${posts.length} publicações`, `${posts.length} posts`)}
              </span>
              {reviewerLine && (
                <>
                  <span className="sep" />
                  <AvatarStack people={reviewers.map((reviewer) => ({ name: reviewer.name, seed: reviewer.email }))} size={20} max={3} />
                  <span className="a-trunc">{reviewerLine}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className={styles.actions}>
          {shareUrl ? (
            <span className={cn("a-linkpill", styles.pill)}>
              <Link2 size={15} />
              <span className={styles.pillText}>
                {origin?.host}/c/<b>{client.slug}</b>
              </span>
              <button type="button" className="cp ml-auto" onClick={handleCopyLink}>
                {copied ? <Check size={13} strokeWidth={2.6} /> : <Copy size={13} />}
                {copied ? tr("Copiado", "Copied") : tr("Copiar link", "Copy link")}
              </button>
            </span>
          ) : (
            canManage &&
            !shareToken && (
              <Button variant="outline" onClick={handleGenerateToken}>
                <Link2 />
                {tr("Gerar link", "Generate link")}
              </Button>
            )
          )}
          {sharePath && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className="a-icon-btn lg bordered" aria-label={tr("Mais ações do link", "More link actions")}>
                  <Ellipsis size={16} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {/* A visão do cliente usa o link da agência, que só quem gerencia recebe. */}
                <DropdownMenuItem asChild>
                  <a href={sharePath} target="_blank" rel="noopener noreferrer">
                    <ExternalLink />
                    {tr("Ver como o cliente", "View as the client")}
                  </a>
                </DropdownMenuItem>
                {canManage && (
                  <DropdownMenuItem onSelect={handleGenerateToken}>
                    <RefreshCw />
                    {tr("Gerar novo link", "Generate a new link")}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {/* Qualquer papel importa: member já cria e edita posts; a cota limita o custo. */}
          {aiImport && (
            <Button variant="ai" className={styles.grow} onClick={() => startImportWith([])}>
              <Sparkles />
              {tr("Importar com IA", "Import with AI")}
            </Button>
          )}
          <Button asChild className={styles.grow}>
            <Link href={createHref()}>
              <Plus strokeWidth={2.2} />
              {tr("Nova publicação", "New post")}
            </Link>
          </Button>
        </div>
      </div>

      <div className="a-tabs" role="tablist">
        {TABS.map((item) => (
          <button key={item.value} type="button" role="tab" aria-selected={tab === item.value} className="a-tab" onClick={() => setTab(item.value)}>
            <item.icon size={15} />
            {tr(item.pt, item.en)}
            {item.value === "reviewers" && tabCount > 0 && <span className="n">{tabCount}</span>}
          </button>
        ))}
      </div>

      {importNotice !== null && (
        <div role="status" className="a-banner ok items-center">
          <Check size={16} strokeWidth={3} className="shrink-0" />
          <b className="a-grow">
            {importNotice === 1
              ? tr("1 publicação criada a partir do planejamento.", "1 post created from the plan.")
              : tr(`${importNotice} publicações criadas a partir do planejamento.`, `${importNotice} posts created from the plan.`)}
          </b>
          <button type="button" className="a-icon-btn sm" onClick={() => setImportNotice(null)} aria-label={tr("Fechar aviso", "Dismiss")}>
            <X size={14} />
          </button>
        </div>
      )}

      {tab === "calendar" &&
        (posts.length === 0 ? (
          <EmptyPlan aiImport={aiImport} newPostHref={createHref()} onFiles={startImportWith} />
        ) : month ? (
          <MonthCalendar
            entries={entries}
            month={month}
            onMonthChange={setMonth}
            onAdd={(dateKey) => router.push(createHref(dateKey))}
            showLegend={false}
            toolbar={<StateFilterChips posts={posts} value={filter} onChange={setFilter} />}
          />
        ) : null)}

      {tab === "posts" &&
        (posts.length === 0 ? (
          <EmptyPlan aiImport={aiImport} newPostHref={createHref()} onFiles={startImportWith} />
        ) : (
          <ClientPostList
            posts={posts}
            filter={filter}
            onFilterChange={setFilter}
            clientSlug={client.slug}
            version={version}
            members={teamMembers}
            onChanged={fetchClient}
          />
        ))}

      {tab === "reviewers" &&
        (latestVersion ? (
          <ClientReviewersTab
            clientSlug={client.slug}
            clientId={client.id}
            clientName={client.name}
            calendarVersionId={latestVersion.id}
            calendarVersionLabel={latestVersion.version}
            shareUrl={shareUrl}
            onCountChange={(count) => {
              setReviewerCount(count);
              if (count !== reviewers.length) fetchClient();
            }}
          />
        ) : (
          <section className="a-card a-empty">
            <b>{tr("Este cliente ainda não tem calendário.", "This client has no calendar yet.")}</b>
          </section>
        ))}

      {tab === "info" && <ClientInfoForm client={client} canManage={canManage} onSaved={fetchClient} />}

      <ImportFlow
        open={aiImportOpen}
        onOpenChange={(open) => {
          setAiImportOpen(open);
          if (!open) setImportFiles([]);
        }}
        clientSlug={client.slug}
        clientName={client.name}
        initialFiles={importFiles}
        onImported={({ created, firstDate }) => {
          setImportFiles([]);
          setImportNotice(created);
          setFilter("all");
          if (firstDate) setMonth(firstDate.slice(0, 7));
          setTab("calendar");
          fetchClient();
          router.refresh();
        }}
      />
    </main>
  );
}
