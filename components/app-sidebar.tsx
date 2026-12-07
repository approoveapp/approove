"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useTheme } from "next-themes";
import {
  CalendarDays,
  ChevronsUpDown,
  CreditCard,
  Inbox,
  Languages,
  LogOut,
  Moon,
  PanelLeft,
  Plus,
  Search,
  Sparkles,
  Store,
  Sun,
  UsersRound,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { clientHref } from "@/lib/routes";
import { Wordmark } from "@/components/v2/wordmark";
import { ClientAvatar, UserAvatar } from "@/components/v2/avatars";
import { useShell } from "@/components/v2/shell-context";
import { useTr } from "@/components/v2/use-tr";

export function useMainNav() {
  const { tr } = useTr();
  const { canManage, needsYou } = useShell();
  return [
    { key: "today", name: tr("Hoje", "Today"), href: "/dashboard", icon: Inbox, count: needsYou },
    { key: "calendar", name: tr("Calendário", "Calendar"), href: "/dashboard/calendar", icon: CalendarDays, count: 0 },
    { key: "clients", name: tr("Clientes", "Clients"), href: "/dashboard/clients", icon: Store, count: 0 },
    // Time e plano são de owner/admin.
    ...(canManage ? [{ key: "team", name: tr("Time", "Team"), href: "/dashboard/team", icon: UsersRound, count: 0 }] : []),
  ];
}

export function isNavActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  // A página de um cliente acende o cliente na lista, não "Clientes".
  if (href === "/dashboard/clients") return pathname === href || pathname === "/dashboard/clients/new";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function UserMenuItems() {
  const { tr, locale } = useTr();
  const { canManage } = useShell();
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <>
      {canManage && (
        <DropdownMenuItem asChild>
          <Link href="/dashboard/settings">
            <CreditCard />
            {tr("Plano e cobrança", "Plan and billing")}
          </Link>
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onSelect={() => setTheme(dark ? "light" : "dark")}>
        {dark ? <Sun /> : <Moon />}
        {dark ? tr("Tema claro", "Light theme") : tr("Tema escuro", "Dark theme")}
      </DropdownMenuItem>
      <DropdownMenuItem asChild>
        {/* Link comum: o proxy grava o idioma antes de a página renderizar de novo. */}
        <a href={locale === "pt-BR" ? "?lang=en" : "?lang=pt"}>
          <Languages />
          {locale === "pt-BR" ? "English" : "Português"}
        </a>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => signOut({ callbackUrl: "/login" })}>
        <LogOut />
        {tr("Sair", "Log out")}
      </DropdownMenuItem>
    </>
  );
}

export function AppSidebar({
  collapsed,
  onToggle,
  onSearch,
}: {
  collapsed: boolean;
  onToggle: () => void;
  onSearch: () => void;
}) {
  const { tr } = useTr();
  const pathname = usePathname();
  const shell = useShell();
  const nav = useMainNav();
  const { user, organization, clients, canManage, aiImports } = shell;
  const aiPct = aiImports && aiImports.limit ? Math.min(100, Math.round((aiImports.used / aiImports.limit) * 100)) : 0;

  return (
    <aside className="a-sb" aria-label={tr("Menu principal", "Main menu")}>
      <div className="a-sb-in">
        <div className="a-sb-top">
          <Link href="/dashboard" className="a-hide-collapsed inline-flex h-8 items-center" aria-label="Approove">
            <Wordmark size={21} />
          </Link>
          <button
            type="button"
            className="a-icon-btn"
            onClick={onToggle}
            aria-label={collapsed ? tr("Abrir menu", "Expand menu") : tr("Recolher menu", "Collapse menu")}
            aria-expanded={!collapsed}
          >
            <PanelLeft size={16} />
          </button>
        </div>

        <button type="button" className="a-sb-search" onClick={onSearch} aria-label={tr("Buscar", "Search")}>
          <Search size={15} className="flex-none" />
          <span className="a-hide-collapsed">{tr("Buscar ou ir para…", "Search or jump to…")}</span>
          <kbd className="a-kbd a-hide-collapsed">⌘K</kbd>
        </button>

        <nav className="a-sb-nav">
          {nav.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={cn("a-nav-item", isNavActive(pathname, item.href) && "on")}
              title={collapsed ? item.name : undefined}
              aria-current={isNavActive(pathname, item.href) ? "page" : undefined}
            >
              <item.icon size={17} />
              <span className="a-nav-label a-hide-collapsed">{item.name}</span>
              {item.count > 0 && <span className="a-nav-count a-hide-collapsed">{item.count}</span>}
            </Link>
          ))}
        </nav>

        <div className="a-sb-label a-hide-collapsed">
          <span>{tr("Clientes", "Clients")}</span>
          {canManage && (
            <Link href="/dashboard/clients/new" className="a-icon-btn sm" aria-label={tr("Novo cliente", "New client")}>
              <Plus size={14} />
            </Link>
          )}
        </div>
        <nav className={cn("a-sb-nav a-sb-clients", collapsed && "mt-3")}>
          {clients.map((client) => {
            const href = clientHref(client.slug);
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={client.id}
                href={href}
                className={cn("a-nav-item", active && "on")}
                title={collapsed ? client.name : undefined}
                aria-current={active ? "page" : undefined}
              >
                <ClientAvatar name={client.name} seed={client.slug} size={20} />
                <span className="a-nav-label a-hide-collapsed">{client.name}</span>
                {client.adjust > 0 ? (
                  <span className="a-nav-pip coral a-hide-collapsed" title={tr("Ajustes pedidos", "Changes requested")}>
                    {client.adjust}
                  </span>
                ) : client.waiting > 0 ? (
                  <span className="a-nav-pip amber a-hide-collapsed" title={tr("Com o cliente", "With the client")}>
                    {client.waiting}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="a-sb-grow" />

        {aiImports && aiImports.limit !== 0 && (
          <Link href={canManage ? "/dashboard/settings" : "/dashboard"} className="a-sb-usage a-hide-collapsed">
            <span className="a-sb-usage-top">
              <Sparkles size={14} />
              <span>{tr("Importações com IA", "AI imports")}</span>
              <b>
                {aiImports.limit === null
                  ? aiImports.used
                  : tr(`${aiImports.used} de ${aiImports.limit}`, `${aiImports.used} of ${aiImports.limit}`)}
              </b>
            </span>
            {aiImports.limit !== null && (
              <span className="a-meter">
                <i style={{ width: `${aiPct}%` }} />
              </span>
            )}
          </Link>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="a-sb-user" aria-label={tr("Conta", "Account")}>
              <UserAvatar name={user.name ?? user.email} image={user.image} seed={user.id} size={30} />
              <span className="a-sb-user-text a-hide-collapsed">
                <b>{user.name || user.email}</b>
                <span>
                  {organization.name} · {organization.planLabel}
                </span>
              </span>
              <ChevronsUpDown size={15} className="a-hide-collapsed flex-none" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-60">
            <DropdownMenuLabel className="normal-case tracking-normal">
              <span className="block truncate text-[13px] font-semibold text-[var(--ink)]">{user.name || user.email}</span>
              <span className="block truncate text-xs font-medium text-[var(--muted-ink)]">{user.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <UserMenuItems />
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
}
