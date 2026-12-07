"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ClientAvatar } from "@/components/v2/avatars";
import { ChannelGlyph } from "@/components/v2/channel";
import { PostThumb } from "@/components/v2/post-thumb";
import { POST_STATES, StatusDot, StatusIcon, postStateColor, postStateLabel, type PostState } from "@/components/v2/status";
import { useTr } from "@/components/v2/use-tr";
import { clockTime, dateKey, longDate, monthTitle } from "@/lib/format-dates";
import { cn } from "@/lib/utils";

export interface CalendarEntry {
  id: string;
  title: string;
  channel: string;
  scheduledAt: string;
  state: PostState;
  cover: string | null;
  href: string;
  /** Só no calendário geral: de quem é a publicação. */
  client?: { name: string; slug: string };
}

const monthKeyOf = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

/** Mês onde o trabalho continua: o da próxima publicação a partir de hoje, senão o da última. */
export function pickCalendarMonth(entries: Array<{ scheduledAt: string }>, focusDate?: string | null) {
  if (focusDate) return focusDate.slice(0, 7);
  const today = dateKey(new Date());
  const days = entries.map((entry) => dateKey(entry.scheduledAt)).sort();
  const next = days.find((day) => day >= today) ?? days[days.length - 1];
  return (next ?? today).slice(0, 7);
}

/**
 * Calendário mensal do painel. Cada publicação é um cartão com miniatura,
 * ponto de estado, canal e horário; "+N" abre o dia inteiro.
 */
export function MonthCalendar({
  entries,
  month,
  onMonthChange,
  onAdd,
  maxPerCell = 2,
  toolbar,
  showLegend = true,
}: {
  entries: CalendarEntry[];
  /** AAAA-MM */
  month: string;
  onMonthChange: (month: string) => void;
  /** Com esta função, cada dia ganha o "+" e o modal do dia ganha "Nova publicação neste dia". */
  onAdd?: (dateKey: string) => void;
  maxPerCell?: number;
  /** Controles extras ao lado do mês (filtros, visões). */
  toolbar?: React.ReactNode;
  showLegend?: boolean;
}) {
  const { tr, locale } = useTr();
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [todayKey, setTodayKey] = useState<string | null>(null);
  useEffect(() => setTodayKey(dateKey(new Date())), []);

  const [year, monthNumber] = month.split("-").map(Number);
  const first = new Date(year, monthNumber - 1, 1);
  const shift = (by: number) => onMonthChange(monthKeyOf(new Date(year, monthNumber - 1 + by, 1)));

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>();
    for (const entry of [...entries].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))) {
      const key = dateKey(entry.scheduledAt);
      const list = map.get(key);
      if (list) list.push(entry);
      else map.set(key, [entry]);
    }
    return map;
  }, [entries]);

  const cells = useMemo(() => {
    const start = new Date(year, monthNumber - 1, 1 - first.getDay());
    const daysInMonth = new Date(year, monthNumber, 0).getDate();
    const total = Math.ceil((first.getDay() + daysInMonth) / 7) * 7;
    return Array.from({ length: total }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  const weekdays = useMemo(() => {
    const format = new Intl.DateTimeFormat(locale, { weekday: "short" });
    // 2 de agosto de 2026 é um domingo.
    return Array.from({ length: 7 }, (_, index) => format.format(new Date(2026, 7, 2 + index)).replace(/\./g, ""));
  }, [locale]);

  const usedStates = POST_STATES.filter((state) => entries.some((entry) => entry.state === state && dateKey(entry.scheduledAt).startsWith(month)));
  const openEntries = openDay ? byDay.get(openDay) ?? [] : [];
  const openDate = openDay ? new Date(`${openDay}T12:00:00`) : null;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="a-toolbar flex-wrap">
        <div className="a-month">
          <button type="button" className="a-icon-btn bordered" onClick={() => shift(-1)} aria-label={tr("Mês anterior", "Previous month")}>
            <ChevronLeft size={16} />
          </button>
          <button type="button" className="a-icon-btn bordered" onClick={() => shift(1)} aria-label={tr("Próximo mês", "Next month")}>
            <ChevronRight size={16} />
          </button>
          <b aria-live="polite">{monthTitle(first, locale)}</b>
        </div>
        {todayKey && !todayKey.startsWith(month) && (
          <button type="button" className="a-btn a-btn-ghost sm" onClick={() => onMonthChange(todayKey.slice(0, 7))}>
            {tr("Hoje", "Today")}
          </button>
        )}
        <span className="a-grow" />
        {toolbar}
      </div>

      <div className="a-cal">
        <div className="a-cal-head">
          {weekdays.map((weekday) => (
            <span key={weekday}>{weekday}</span>
          ))}
        </div>
        <div className="a-cal-grid">
          {cells.map((day, index) => {
            const key = dateKey(day);
            const inMonth = day.getMonth() === monthNumber - 1;
            const list = inMonth ? byDay.get(key) ?? [] : [];
            const isToday = key === todayKey;
            const lastRow = index >= cells.length - 7;
            const weekend = index % 7 === 0 || index % 7 === 6;
            const shown = list.length > maxPerCell ? list.slice(0, maxPerCell - 1 || 1) : list;
            const hidden = list.length - shown.length;
            return (
              <div
                key={key}
                className={cn("a-cal-cell", !inMonth && "out", isToday && "today", todayKey && key < todayKey && "past", weekend && "we", lastRow && "last-row")}
              >
                <div className="a-cal-day">
                  <span className="a-cal-num">{day.getDate()}</span>
                  {isToday && <span className="a-cal-today max-md:hidden">{tr("Hoje", "Today")}</span>}
                  {inMonth && onAdd && (
                    <button
                      type="button"
                      className="a-cal-add max-md:hidden"
                      onClick={() => onAdd(key)}
                      aria-label={tr(`Nova publicação em ${longDate(day, locale)}`, `New post on ${longDate(day, locale)}`)}
                    >
                      <Plus size={13} strokeWidth={2.2} />
                    </button>
                  )}
                </div>
                {shown.map((entry) => (
                  <Link key={entry.id} href={entry.href} className="a-ev" title={entry.title}>
                    <span className="a-ev-thumb">
                      <PostThumb url={entry.cover} size={34} radius={7} className="!h-full !w-full" />
                      <i className="a-ev-dot" style={{ background: postStateColor(entry.state) }} />
                    </span>
                    <span className="a-ev-text">
                      <span className="a-ev-title">{entry.title || tr("Sem título", "Untitled")}</span>
                      <span className="a-ev-meta">
                        {entry.client && <ClientAvatar name={entry.client.name} seed={entry.client.slug} size={13} />}
                        <ChannelGlyph channel={entry.channel} size={14} />
                        <span>{clockTime(entry.scheduledAt, locale)}</span>
                      </span>
                    </span>
                  </Link>
                ))}
                {hidden > 0 && (
                  <button type="button" className="a-ev-more" onClick={() => setOpenDay(key)}>
                    +{hidden} <span className="max-md:hidden">{hidden > 1 ? tr("publicações", "posts") : tr("publicação", "post")}</span>
                  </button>
                )}
                {/* No celular a célula inteira abre o dia. */}
                {inMonth && (list.length > 0 || onAdd) && (
                  <button
                    type="button"
                    className="absolute inset-0 md:hidden"
                    aria-label={longDate(day, locale)}
                    onClick={() => (list.length > 0 ? setOpenDay(key) : onAdd?.(key))}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {showLegend && usedStates.length > 0 && (
        <div className="a-legend flex-wrap">
          {usedStates.map((state) => (
            <span key={state}>
              <StatusDot state={state} />
              {postStateLabel(state, locale)}
            </span>
          ))}
        </div>
      )}

      <Dialog open={openDay !== null} onOpenChange={(open) => !open && setOpenDay(null)}>
        <DialogContent className="w-[440px] gap-0 overflow-hidden p-0" aria-describedby={undefined}>
          <div className="px-6 pb-3 pt-5">
            <div className="a-eyebrow">{openDate ? new Intl.DateTimeFormat(locale, { weekday: "long" }).format(openDate) : ""}</div>
            <DialogTitle className="mt-1 text-lg">
              {openDate ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(openDate) : ""}
            </DialogTitle>
          </div>
          <div className="max-h-[52vh] overflow-y-auto">
            {openEntries.map((entry) => (
              <Link key={entry.id} href={entry.href} className="a-list-row pl-6">
                <PostThumb url={entry.cover} size={44} radius={9} />
                <div className="a-grow">
                  <div className="a-t1 a-trunc">{entry.title || tr("Sem título", "Untitled")}</div>
                  <div className="a-t2">
                    {entry.client && (
                      <>
                        <ClientAvatar name={entry.client.name} seed={entry.client.slug} size={14} />
                        <span className="a-trunc">{entry.client.name}</span>
                        <span className="sep" />
                      </>
                    )}
                    <ChannelGlyph channel={entry.channel} size={15} />
                    <span>{clockTime(entry.scheduledAt, locale)}</span>
                  </div>
                </div>
                <StatusIcon state={entry.state} locale={locale} size={24} />
              </Link>
            ))}
          </div>
          {onAdd && openDay && (
            <div className="border-t border-[var(--line-2)] bg-[var(--paper)] px-5 py-3.5">
              <button
                type="button"
                className="a-btn a-btn-outline block"
                onClick={() => {
                  const key = openDay;
                  setOpenDay(null);
                  onAdd(key);
                }}
              >
                <Plus size={15} />
                {tr("Nova publicação neste dia", "New post on this day")}
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
