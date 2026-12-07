"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Ellipsis,
  ExternalLink,
  ImageIcon,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Store,
  Trash2,
  TriangleAlert,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AvatarStack, ClientAvatar } from "@/components/v2/avatars";
import { StatusIcon, type PostState } from "@/components/v2/status";
import { useShell } from "@/components/v2/shell-context";
import { useTr } from "@/components/v2/use-tr";
import { DeleteClientDialog } from "@/components/clients/delete-client-dialog";
import { clockTime, dateKey, shortDate } from "@/lib/format-dates";
import { isVideoUrl } from "@/lib/media-utils";
import { clientHref, importHref } from "@/lib/routes";
import { cn } from "@/lib/utils";
import styles from "@/components/clients/clients.module.css";

interface ClientData {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  counts: Record<PostState, number>;
  covers: string[];
  nextAt: string | null;
  reviewers: Array<{ name: string; email: string }>;
  stats: { total: number };
  latestToken?: string;
  versions: Array<{ version: string }>;
}

interface PlanInfo {
  label: string;
  clientLimit: number | null;
}

function Cover({ url }: { url: string }) {
  if (isVideoUrl(url)) return <video src={url} muted playsInline preload="metadata" className={styles.art} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" loading="lazy" className={styles.art} />;
}

export default function ClientsPage() {
  const { tr, locale } = useTr();
  const { aiImports } = useShell();
  const [clients, setClients] = useState<ClientData[]>([]);
  const [plan, setPlan] = useState<PlanInfo | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [clientToDelete, setClientToDelete] = useState<ClientData | null>(null);

  const fetchClients = useCallback(async () => {
    setLoadError(null);
    try {
      const response = await fetch("/api/clients");
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setLoadError(
          typeof data.error === "string"
            ? data.error
            : tr("Erro ao carregar clientes. Tente novamente.", "Unable to load clients. Please try again.")
        );
        return;
      }
      setClients(data.clients);
      setPlan(data.plan ?? null);
      setCanManage(data.canManage === true);
    } catch {
      setLoadError(tr("Erro de conexão. Verifique sua rede e tente novamente.", "Connection error. Check your network and try again."));
    } finally {
      setLoading(false);
    }
  }, [tr]);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  const term = search.trim().toLowerCase();
  const filtered = term ? clients.filter((client) => client.name.toLowerCase().includes(term) || client.slug.includes(term)) : clients;
  const totalPosts = clients.reduce((sum, client) => sum + client.stats.total, 0);
  const atLimit = plan?.clientLimit != null && clients.length >= plan.clientLimit;

  const since = (value: string) => {
    const text = new Intl.DateTimeFormat(locale, { month: "short", year: "numeric" }).format(new Date(value)).replace(/\./g, "").replace(" de ", " ");
    return tr(`desde ${text}`, `since ${text}`);
  };
  const nextLabel = (value: string) => {
    const date = new Date(value);
    return dateKey(date) === dateKey(new Date()) ? `${tr("hoje", "today")}, ${clockTime(date, locale)}` : shortDate(date, locale);
  };

  return (
    <main className="a-page">
      <div className="a-page-head">
        <div>
          <h1 className="a-h1">{tr("Clientes", "Clients")}</h1>
          {!loading && !loadError && clients.length > 0 && (
            <p className="a-lede">
              {clients.length === 1 ? tr("1 cliente", "1 client") : tr(`${clients.length} clientes`, `${clients.length} clients`)}
              {" · "}
              {totalPosts === 1 ? tr("1 publicação", "1 post") : tr(`${totalPosts} publicações`, `${totalPosts} posts`)}
            </p>
          )}
        </div>
        {clients.length > 0 && (
          <div className="a-actions">
            <label className={cn("a-input", styles.search)}>
              <Search size={15} className="shrink-0 text-[var(--muted-ink)]" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={tr("Buscar cliente", "Search clients")}
                aria-label={tr("Buscar cliente", "Search clients")}
              />
            </label>
            {canManage && (
              <Button asChild>
                <Link href="/dashboard/clients/new">
                  <Plus strokeWidth={2.2} />
                  {tr("Novo cliente", "New client")}
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>

      {loadError ? (
        <section className="a-card a-empty">
          <span className="a-empty-ic">
            <TriangleAlert size={22} />
          </span>
          <b>{tr("Não foi possível carregar os clientes", "Unable to load clients")}</b>
          <span>{loadError}</span>
          <Button
            variant="outline"
            className="mt-2"
            onClick={() => {
              setLoading(true);
              fetchClients();
            }}
          >
            <RefreshCw />
            {tr("Tentar novamente", "Try again")}
          </Button>
        </section>
      ) : loading ? (
        <div className={styles.cgrid} aria-busy="true">
          {[0, 1, 2].map((index) => (
            <div key={index} className={styles.skel} />
          ))}
        </div>
      ) : clients.length === 0 ? (
        <section className="a-card a-empty">
          <span className="a-empty-ic">
            <Store size={22} />
          </span>
          <b>{tr("Nenhum cliente ainda", "No clients yet")}</b>
          {canManage ? (
            <Button asChild className="mt-2">
              <Link href="/dashboard/clients/new">
                <Plus strokeWidth={2.2} />
                {tr("Novo cliente", "New client")}
              </Link>
            </Button>
          ) : (
            <span>{tr("Quem administra o workspace cadastra os clientes.", "Workspace admins add the clients.")}</span>
          )}
        </section>
      ) : filtered.length === 0 ? (
        <section className="a-card a-empty">
          <span className="a-empty-ic">
            <Search size={22} />
          </span>
          <b>{tr("Nenhum cliente encontrado", "No clients found")}</b>
          <Button variant="outline" className="mt-2" onClick={() => setSearch("")}>
            {tr("Limpar busca", "Clear search")}
          </Button>
        </section>
      ) : (
        <div className={styles.cgrid}>
          {filtered.map((client) => {
            const production = client.counts.copy + client.counts.design + client.counts.review;
            const bar: Array<[number, string]> = [
              [production, "var(--purple)"],
              [client.counts.client, "var(--amber)"],
              [client.counts.adjust, "var(--coral)"],
              [client.counts.ok, "var(--green)"],
            ];
            const flag: PostState | null = client.counts.adjust > 0 ? "adjust" : client.counts.client > 0 ? "client" : null;
            const version = client.versions[0]?.version ?? "v1";
            return (
              <article key={client.id} className={cn("a-card", styles.ccard)}>
                <Link href={clientHref(client.slug)} className={styles.cover} aria-label={client.name} />
                <div className={cn("a-row gap-3", styles.above, styles.through)}>
                  <ClientAvatar name={client.name} seed={client.slug} size={40} />
                  <div className="a-grow">
                    <h3 className="a-trunc">{client.name}</h3>
                    <div className="a-t2 !mt-0.5">{since(client.createdAt)}</div>
                  </div>
                  {flag && (
                    <StatusIcon
                      state={flag}
                      locale={locale}
                      size={26}
                      className="pointer-events-auto"
                    />
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button type="button" className="a-icon-btn pointer-events-auto" aria-label={tr(`Ações de ${client.name}`, `Actions for ${client.name}`)}>
                        <Ellipsis size={16} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      {aiImports && (
                        <DropdownMenuItem asChild>
                          <Link href={importHref(client.slug)}>
                            <Sparkles className="!text-[var(--purple)]" />
                            {tr("Importar com IA", "Import with AI")}
                          </Link>
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem asChild>
                        <Link href={clientHref(client.slug, "reviewers")}>
                          <UserPlus />
                          {tr("Revisores", "Reviewers")}
                        </Link>
                      </DropdownMenuItem>
                      {client.latestToken && (
                        <DropdownMenuItem asChild>
                          <a href={`/c/${client.slug}/${version}?t=${client.latestToken}`} target="_blank" rel="noopener noreferrer">
                            <ExternalLink />
                            {tr("Ver como o cliente", "View as the client")}
                          </a>
                        </DropdownMenuItem>
                      )}
                      {canManage && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="a-menu-item danger" onSelect={() => setClientToDelete(client)}>
                            <Trash2 />
                            {tr("Excluir cliente", "Delete client")}
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className={cn(styles.strip, styles.above, styles.through)}>
                  {[0, 1, 2, 3].map((index) =>
                    client.covers[index] ? (
                      <Cover key={index} url={client.covers[index]} />
                    ) : (
                      <span key={index} className={styles.slot}>
                        <ImageIcon size={16} />
                      </span>
                    )
                  )}
                </div>

                <div className={cn("a-col gap-2", styles.above, styles.through)}>
                  <div className={styles.sbar}>
                    {client.stats.total === 0 ? (
                      <i className={styles.none} />
                    ) : (
                      bar.map(([count, color]) => (count ? <i key={color} style={{ flex: count, background: color }} /> : null))
                    )}
                  </div>
                  <div className={styles.sleg}>
                    <span>
                      <i className="a-dot" style={{ background: "var(--purple)" }} />
                      <b>{production}</b> {tr("em produção", "in production")}
                    </span>
                    <span>
                      <i className="a-dot" style={{ background: "var(--amber)" }} />
                      <b>{client.counts.client}</b> {tr("com o cliente", "with the client")}
                    </span>
                    <span>
                      <i className="a-dot" style={{ background: "var(--green)" }} />
                      <b>{client.counts.ok}</b> {client.counts.ok === 1 ? tr("aprovada", "approved") : tr("aprovadas", "approved")}
                    </span>
                  </div>
                </div>

                <div className={cn(styles.foot, styles.above, styles.through)}>
                  {client.reviewers.length > 0 ? (
                    <AvatarStack people={client.reviewers.map((reviewer) => ({ name: reviewer.name, seed: reviewer.email }))} size={22} max={3} />
                  ) : canManage ? (
                    <Link href={clientHref(client.slug, "reviewers")} className="a-chip a-c-line plain pointer-events-auto">
                      <UserPlus size={13} />
                      {tr("Convidar revisor", "Invite reviewer")}
                    </Link>
                  ) : null}
                  <span className="a-grow" />
                  {client.nextAt ? (
                    <>
                      <CalendarDays size={13} />
                      <span>
                        {tr("Próxima:", "Next:")} <b>{nextLabel(client.nextAt)}</b>
                      </span>
                    </>
                  ) : (
                    <span>{client.stats.total === 0 ? tr("Sem publicações", "No posts") : tr("Nada agendado", "Nothing scheduled")}</span>
                  )}
                </div>
              </article>
            );
          })}

          {canManage && !term && (
            <Link href={atLimit ? "/dashboard/settings" : "/dashboard/clients/new"} className={cn("a-card", styles.ccard, styles.add)}>
              <span className={styles.plus}>
                <Plus size={20} />
              </span>
              <div>
                <div className="a-t1">{atLimit ? tr("Ver planos", "See plans") : tr("Novo cliente", "New client")}</div>
                {plan?.clientLimit != null && (
                  <div className="a-t2 justify-center">
                    {tr(`${clients.length} de ${plan.clientLimit} no plano ${plan.label}`, `${clients.length} of ${plan.clientLimit} on the ${plan.label} plan`)}
                  </div>
                )}
              </div>
            </Link>
          )}
        </div>
      )}

      <DeleteClientDialog
        client={clientToDelete}
        onClose={() => setClientToDelete(null)}
        onDeleted={(deleted) => setClients((previous) => previous.filter((client) => client.id !== deleted.id))}
      />
    </main>
  );
}
