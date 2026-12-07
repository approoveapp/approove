"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CornerDownLeft, CreditCard, FileText, Inbox, Plus, Search, Sparkles, Store, UsersRound, type LucideIcon } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ClientAvatar } from "@/components/v2/avatars";
import { useShell } from "@/components/v2/shell-context";
import { useTr } from "@/components/v2/use-tr";
import { clientHref, importHref, newPostHref, postHref } from "@/lib/routes";

type Item = {
  id: string;
  group: string;
  label: string;
  hint?: string;
  href: string;
  icon?: LucideIcon;
  client?: { name: string; slug: string };
  ai?: boolean;
};

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Busca do painel (⌘K): telas, clientes, publicações recentes e ações. */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { tr, locale } = useTr();
  const router = useRouter();
  const shell = useShell();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const items = useMemo<Item[]>(() => {
    const go = tr("Ir para", "Go to");
    const clientsGroup = tr("Clientes", "Clients");
    const actions = tr("Ações", "Actions");
    const postsGroup = tr("Publicações", "Posts");
    const byId = new Map(shell.clients.map((client) => [client.id, client]));
    const list: Item[] = [
      { id: "nav-today", group: go, label: tr("Hoje", "Today"), href: "/dashboard", icon: Inbox },
      { id: "nav-calendar", group: go, label: tr("Calendário", "Calendar"), href: "/dashboard/calendar", icon: CalendarDays },
      { id: "nav-clients", group: go, label: tr("Clientes", "Clients"), href: "/dashboard/clients", icon: Store },
    ];
    if (shell.canManage) {
      list.push(
        { id: "nav-team", group: go, label: tr("Time", "Team"), href: "/dashboard/team", icon: UsersRound },
        { id: "nav-plan", group: go, label: tr("Plano e cobrança", "Plan and billing"), href: "/dashboard/settings", icon: CreditCard },
        { id: "act-client", group: actions, label: tr("Novo cliente", "New client"), href: "/dashboard/clients/new", icon: Plus }
      );
    }
    for (const client of shell.clients) {
      list.push({ id: `c-${client.id}`, group: clientsGroup, label: client.name, href: clientHref(client.slug), client });
    }
    for (const client of shell.clients) {
      list.push({
        id: `new-${client.id}`,
        group: actions,
        label: tr(`Nova publicação em ${client.name}`, `New post for ${client.name}`),
        href: newPostHref(client.slug, client.version),
        icon: Plus,
      });
      if (shell.aiImports && shell.aiImports.limit !== 0) {
        list.push({
          id: `ai-${client.id}`,
          group: actions,
          label: tr(`Importar com IA em ${client.name}`, `Import with AI for ${client.name}`),
          href: importHref(client.slug),
          icon: Sparkles,
          ai: true,
        });
      }
    }
    const dateFormat = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
    for (const post of shell.posts) {
      const client = byId.get(post.clientId);
      if (!client) continue;
      list.push({
        id: `p-${post.id}`,
        group: postsGroup,
        label: post.title || tr("Sem título", "Untitled"),
        hint: `${client.name} · ${dateFormat.format(new Date(post.scheduledAt))}`,
        href: postHref(client.slug, client.version, post.id),
        icon: FileText,
      });
    }
    return list;
  }, [shell, tr, locale]);

  const results = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return items.filter((item) => !item.id.startsWith("p-") && !item.id.startsWith("new-") && !item.id.startsWith("ai-"));
    return items.filter((item) => normalize(`${item.label} ${item.hint ?? ""}`).includes(q)).slice(0, 40);
  }, [items, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setIndex(0);
  }, [open]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  const run = (item: Item | undefined) => {
    if (!item) return;
    onOpenChange(false);
    router.push(item.href);
  };

  let lastGroup = "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="top-[108px] w-[620px] max-w-[calc(100vw-24px)] translate-y-0 gap-0 overflow-hidden p-0 data-[state=closed]:slide-out-to-top-[100px] data-[state=open]:slide-in-from-top-[100px] [&>button]:hidden"
        aria-describedby={undefined}
      >
        <DialogTitle className="sr-only">{tr("Buscar", "Search")}</DialogTitle>
        <div className="flex h-[54px] items-center gap-3 border-b border-[var(--line-2)] px-4">
          <Search size={18} className="flex-none text-[var(--muted-ink)]" />
          <input
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setIndex(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setIndex((current) => Math.min(results.length - 1, current + 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setIndex((current) => Math.max(0, current - 1));
              } else if (event.key === "Enter") {
                event.preventDefault();
                run(results[index]);
              }
            }}
            placeholder={tr("Buscar cliente, publicação ou ação…", "Search clients, posts or actions…")}
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-[var(--ink)] outline-none placeholder:text-[var(--faint)]"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-results"
            aria-activedescendant={results[index] ? `cmd-${results[index].id}` : undefined}
          />
          <kbd className="a-kbd">esc</kbd>
        </div>
        <div ref={listRef} id="command-results" role="listbox" className="max-h-[420px] overflow-y-auto p-1.5">
          {results.length === 0 && (
            <p className="px-3 py-8 text-center text-[13.5px] text-[var(--muted-ink)]">
              {tr("Nada encontrado para", "Nothing found for")} “{query}”
            </p>
          )}
          {results.map((item, itemIndex) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            const Icon = item.icon;
            return (
              <div key={item.id}>
                {header && <div className="a-menu-label">{header}</div>}
                <button
                  type="button"
                  id={`cmd-${item.id}`}
                  role="option"
                  aria-selected={itemIndex === index}
                  data-index={itemIndex}
                  className={`a-menu-item h-10 text-left ${itemIndex === index ? "on" : ""}`}
                  onMouseMove={() => setIndex(itemIndex)}
                  onClick={() => run(item)}
                >
                  {item.client ? (
                    <ClientAvatar name={item.client.name} seed={item.client.slug} size={20} />
                  ) : Icon ? (
                    <Icon size={16} style={item.ai ? { color: "var(--purple)" } : undefined} />
                  ) : null}
                  <span className="a-trunc">{item.label}</span>
                  {item.hint && <span className="a-trunc ml-auto pl-3 text-xs font-normal text-[var(--muted-ink)]">{item.hint}</span>}
                  {itemIndex === index && !item.hint && <CornerDownLeft size={14} className="ml-auto" />}
                </button>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
