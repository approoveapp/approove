"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, CircleHelp, Menu, Plus, Search } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AppSidebar, UserMenuItems, isNavActive, useMainNav } from "@/components/app-sidebar";
import { CommandPalette } from "@/components/v2/command-palette";
import { ClientAvatar } from "@/components/v2/avatars";
import { Wordmark } from "@/components/v2/wordmark";
import { useShell } from "@/components/v2/shell-context";
import { useTr } from "@/components/v2/use-tr";
import { cn } from "@/lib/utils";
import { newPostHref } from "@/lib/routes";

const COLLAPSED_KEY = "approove-sidebar-collapsed";

type Crumb = { label: string; href?: string; client?: { name: string; slug: string } };

function useCrumbs(): Crumb[] {
  const { tr } = useTr();
  const pathname = usePathname();
  const { clients } = useShell();
  if (pathname === "/dashboard") return [{ label: tr("Hoje", "Today") }];
  if (pathname.startsWith("/dashboard/calendar")) return [{ label: tr("Calendário", "Calendar") }];
  if (pathname.startsWith("/dashboard/team")) return [{ label: tr("Time", "Team") }];
  if (pathname.startsWith("/dashboard/settings")) return [{ label: tr("Plano e cobrança", "Plan and billing") }];
  if (pathname === "/dashboard/clients") return [{ label: tr("Clientes", "Clients") }];
  if (pathname.startsWith("/dashboard/clients/")) {
    const slug = pathname.split("/")[3];
    const root = { label: tr("Clientes", "Clients"), href: "/dashboard/clients" };
    if (slug === "new") return [root, { label: tr("Novo cliente", "New client") }];
    const client = clients.find((item) => item.slug === slug);
    return [root, { label: client?.name ?? slug, client: client ? { name: client.name, slug: client.slug } : undefined }];
  }
  return [];
}

/** Casca do painel: menu lateral, barra do topo com o caminho, busca e a barra do celular. */
export function AppShell({ children, topbarExtra }: { children: React.ReactNode; topbarExtra?: React.ReactNode }) {
  const { tr, locale } = useTr();
  const pathname = usePathname();
  const shell = useShell();
  const nav = useMainNav();
  const crumbs = useCrumbs();
  const [collapsed, setCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSED_KEY) === "1");
    } catch {
      // sem acesso ao armazenamento: o menu fica aberto
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggle = () =>
    setCollapsed((current) => {
      try {
        window.localStorage.setItem(COLLAPSED_KEY, current ? "0" : "1");
      } catch {
        // idem
      }
      return !current;
    });

  const mobileNav = nav.filter((item) => item.key !== "team");

  return (
    <div className={cn("a-app", collapsed && "collapsed")}>
      <AppSidebar collapsed={collapsed} onToggle={toggle} onSearch={() => setSearchOpen(true)} />

      <div className="a-main">
        <header className="a-topbar">
          <Link href="/dashboard" className="lg:hidden" aria-label="Approove">
            <Wordmark size={20} />
          </Link>
          <nav className="a-crumbs max-lg:hidden" aria-label={tr("Caminho", "Breadcrumb")}>
            {crumbs.map((crumb, crumbIndex) => {
              const last = crumbIndex === crumbs.length - 1;
              const content = (
                <>
                  {crumb.client && <ClientAvatar name={crumb.client.name} seed={crumb.client.slug} size={18} />}
                  {crumb.label}
                </>
              );
              return (
                <span key={crumb.label} className="contents">
                  {crumb.href && !last ? (
                    <Link href={crumb.href} className="a-crumb">
                      {content}
                    </Link>
                  ) : (
                    <span className={cn("a-crumb", last && "on")} aria-current={last ? "page" : undefined}>
                      {content}
                    </span>
                  )}
                  {!last && <ChevronRight size={13} className="a-crumb-sep" aria-hidden="true" />}
                </span>
              );
            })}
          </nav>
          <div className="a-topbar-right">
            {topbarExtra}
            <button type="button" className="a-icon-btn lg:hidden" onClick={() => setSearchOpen(true)} aria-label={tr("Buscar", "Search")}>
              <Search size={18} />
            </button>
            <a
              className="a-icon-btn"
              href={locale === "pt-BR" ? "/como-funciona" : "/en/how-it-works"}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={tr("Como funciona", "How it works")}
              title={tr("Como funciona", "How it works")}
            >
              <CircleHelp size={17} />
            </a>
          </div>
        </header>

        {children}
      </div>

      <nav className="a-tabbar" aria-label={tr("Menu", "Menu")}>
        {mobileNav.slice(0, 2).map((item) => (
          <Link key={item.key} href={item.href} className={cn(isNavActive(pathname, item.href) && "on")}>
            <item.icon size={20} />
            {item.name}
          </Link>
        ))}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={tr("Nova publicação", "New post")}>
              <span className="a-fab">
                <Plus size={22} strokeWidth={2.2} />
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="center" className="max-h-[60vh] w-64">
            <DropdownMenuLabel>{tr("Nova publicação em", "New post for")}</DropdownMenuLabel>
            {shell.clients.length === 0 && (
              <DropdownMenuItem asChild>
                <Link href="/dashboard/clients/new">
                  <Plus />
                  {tr("Criar o primeiro cliente", "Create your first client")}
                </Link>
              </DropdownMenuItem>
            )}
            {shell.clients.map((client) => (
              <DropdownMenuItem key={client.id} asChild>
                <Link href={newPostHref(client.slug, client.version)}>
                  <ClientAvatar name={client.name} seed={client.slug} size={20} />
                  <span className="a-trunc">{client.name}</span>
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {mobileNav.slice(2, 3).map((item) => (
          <Link key={item.key} href={item.href} className={cn((isNavActive(pathname, item.href) || pathname.startsWith("/dashboard/clients/")) && "on")}>
            <item.icon size={20} />
            {item.name}
          </Link>
        ))}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button">
              <Menu size={20} />
              {tr("Mais", "More")}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="end" className="w-60">
            <DropdownMenuLabel className="normal-case tracking-normal">
              <span className="block truncate text-[13px] font-semibold text-[var(--ink)]">{shell.user.name || shell.user.email}</span>
              <span className="block truncate text-xs font-medium text-[var(--muted-ink)]">
                {shell.organization.name} · {shell.organization.planLabel}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {nav
              .filter((item) => item.key === "team")
              .map((item) => (
                <DropdownMenuItem key={item.key} asChild>
                  <Link href={item.href}>
                    <item.icon />
                    {item.name}
                  </Link>
                </DropdownMenuItem>
              ))}
            <UserMenuItems />
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>

      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
