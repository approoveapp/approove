"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, ChevronDown, Plus, Store } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Link from "next/link";
import { ClientAvatar } from "@/components/v2/avatars";
import { MonthCalendar, pickCalendarMonth, type CalendarEntry } from "@/components/v2/month-calendar";
import { POST_STATES, StatusDot, postStateLabel, type PostState } from "@/components/v2/status";
import { useTr } from "@/components/v2/use-tr";
import { dateKey } from "@/lib/format-dates";
import { newPostHref, postHref } from "@/lib/routes";
import type { OverviewClient, OverviewPost } from "@/lib/workspace-overview";

const isState = (value: string | null): value is PostState => POST_STATES.includes(value as PostState);

export function AllCalendarView({ clients, posts }: { clients: OverviewClient[]; posts: OverviewPost[] }) {
  const { tr, locale } = useTr();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialState = searchParams.get("state");
  const [state, setState] = useState<PostState | null>(isState(initialState) ? initialState : null);
  const [clientId, setClientId] = useState<string | null>(null);
  const [month, setMonth] = useState(() => pickCalendarMonth(posts.filter((post) => !isState(initialState) || post.state === initialState)));

  const clientsById = useMemo(() => new Map(clients.map((client) => [client.id, client])), [clients]);
  const selectedClient = clientId ? clientsById.get(clientId) : null;

  const inMonth = posts.filter((post) => dateKey(post.scheduledAt).startsWith(month) && (!clientId || post.clientId === clientId));
  const entries: CalendarEntry[] = posts
    .filter((post) => (!clientId || post.clientId === clientId) && (!state || post.state === state))
    .flatMap((post) => {
      const client = clientsById.get(post.clientId);
      if (!client) return [];
      return [
        {
          id: post.id,
          title: post.title,
          channel: post.channel,
          scheduledAt: post.scheduledAt,
          state: post.state,
          cover: post.cover,
          href: postHref(client.slug, client.version, post.id),
          client: { name: client.name, slug: client.slug },
        },
      ];
    });

  return (
    <main className="a-page wide">
      <div className="a-page-head">
        <div>
          <h1 className="a-h1">{tr("Calendário", "Calendar")}</h1>
          <p className="a-lede">
            {clients.length === 0
              ? tr("As publicações de todos os clientes aparecem aqui.", "Posts from every client show up here.")
              : selectedClient
                ? selectedClient.name
                : clients.length === 1
                  ? tr("1 cliente", "1 client")
                  : tr(`${clients.length} clientes, um mês só.`, `${clients.length} clients, one month.`)}
          </p>
        </div>
        {clients.length > 0 && (
          <div className="a-actions">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className="a-btn a-btn-outline">
                  {selectedClient ? <ClientAvatar name={selectedClient.name} seed={selectedClient.slug} size={18} /> : <Store size={15} />}
                  <span className="a-trunc max-w-[160px]">{selectedClient ? selectedClient.name : tr("Todos os clientes", "All clients")}</span>
                  <ChevronDown size={14} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-[60vh] w-64">
                <DropdownMenuItem onSelect={() => setClientId(null)}>
                  <Store />
                  {tr("Todos os clientes", "All clients")}
                  {!clientId && <Check className="ml-auto" />}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {clients.map((client) => (
                  <DropdownMenuItem key={client.id} onSelect={() => setClientId(client.id)}>
                    <ClientAvatar name={client.name} seed={client.slug} size={20} />
                    <span className="a-trunc">{client.name}</span>
                    {clientId === client.id && <Check className="ml-auto" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className="a-btn a-btn-primary">
                  <Plus size={16} strokeWidth={2.2} />
                  {tr("Nova publicação", "New post")}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-[60vh] w-64">
                <DropdownMenuLabel>{tr("Nova publicação em", "New post for")}</DropdownMenuLabel>
                {clients.map((client) => (
                  <DropdownMenuItem key={client.id} asChild>
                    <Link href={newPostHref(client.slug, client.version)}>
                      <ClientAvatar name={client.name} seed={client.slug} size={20} />
                      <span className="a-trunc">{client.name}</span>
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      <div className="a-fchips" role="group" aria-label={tr("Filtrar por situação", "Filter by status")}>
        <button type="button" className="a-fchip" aria-pressed={state === null} onClick={() => setState(null)}>
          {tr("Todas", "All")}
          <span className="n">{inMonth.length}</span>
        </button>
        {POST_STATES.map((item) => {
          const count = inMonth.filter((post) => post.state === item).length;
          if (count === 0 && state !== item) return null;
          return (
            <button key={item} type="button" className="a-fchip" aria-pressed={state === item} onClick={() => setState(state === item ? null : item)}>
              <StatusDot state={item} />
              {postStateLabel(item, locale)}
              <span className="n">{count}</span>
            </button>
          );
        })}
      </div>

      <MonthCalendar
        entries={entries}
        month={month}
        onMonthChange={setMonth}
        maxPerCell={3}
        onAdd={selectedClient ? (day) => router.push(newPostHref(selectedClient.slug, selectedClient.version, day)) : undefined}
      />
    </main>
  );
}
