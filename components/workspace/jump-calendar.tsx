"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ChannelGlyph } from "@/components/v2/channel";
import { PostThumb, postCoverUrl } from "@/components/v2/post-thumb";
import { StatusIcon, postStateColor, type PostState } from "@/components/v2/status";
import { useTr } from "@/components/v2/use-tr";
import type { Post } from "@/components/post-slide";
import { clockTime, dateKey, monthTitle } from "@/lib/format-dates";
import { cn } from "@/lib/utils";
import s from "./workspace.module.css";

interface JumpCalendarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  posts: Post[];
  currentPostId: string | null;
  stateOf: (post: Post) => PostState;
  onSelect: (postId: string) => void;
  /** Com esta função o dia ganha "Nova publicação neste dia". */
  onNew?: (dateKey: string) => void;
}

/** Ir para outro dia: mês à esquerda, publicações do dia à direita. */
export function JumpCalendar({ open, onOpenChange, posts, currentPostId, stateOf, onSelect, onNew }: JumpCalendarProps) {
  const { tr, locale } = useTr();
  const current = posts.find((post) => post.id === currentPostId) ?? null;
  const [day, setDay] = useState<string>(() => dateKey(current?.scheduledAt ?? new Date()));
  const [month, setMonth] = useState<Date>(() => new Date());
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const base = current ? new Date(current.scheduledAt) : new Date();
    setDay(dateKey(base));
    setMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    setToday(dateKey(new Date()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentPostId]);

  const byDay = useMemo(() => {
    const map = new Map<string, Post[]>();
    for (const post of posts) {
      const key = dateKey(post.scheduledAt);
      map.set(key, [...(map.get(key) ?? []), post]);
    }
    return map;
  }, [posts]);

  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    const weeks = Math.ceil((first.getDay() + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7);
    return Array.from({ length: weeks * 7 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [month]);

  const weekdays = locale === "pt-BR" ? ["D", "S", "T", "Q", "Q", "S", "S"] : ["S", "M", "T", "W", "T", "F", "S"];
  const dayDate = new Date(`${day}T12:00:00`);
  const dayPosts = byDay.get(day) ?? [];
  const weekdayName = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(dayDate);
  const dayName = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(dayDate);
  const shift = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-[760px]" data-component="jump-calendar">
        <DialogTitle className="sr-only">{tr("Ir para outro dia", "Go to another day")}</DialogTitle>
        <div className={s.jump}>
          <div className={s.jumpCal}>
            <div className={s.jumpHead}>
              <h2>{monthTitle(month, locale)}</h2>
              <button type="button" className="a-icon-btn bordered" onClick={() => shift(-1)} aria-label={tr("Mês anterior", "Previous month")}>
                <ChevronLeft size={16} />
              </button>
              <button type="button" className="a-icon-btn bordered" onClick={() => shift(1)} aria-label={tr("Próximo mês", "Next month")}>
                <ChevronRight size={16} />
              </button>
            </div>
            <div className={s.mcal}>
              {weekdays.map((name, index) => (
                <div key={index} className={s.mcalH}>{name}</div>
              ))}
              {cells.map((date) => {
                const key = dateKey(date);
                const list = byDay.get(key) ?? [];
                return (
                  <button
                    key={key}
                    type="button"
                    className={cn(
                      s.mcalD,
                      date.getMonth() !== month.getMonth() && s.out,
                      list.length > 0 && s.has,
                      key === today && s.today,
                      key === day && s.on
                    )}
                    onClick={() => setDay(key)}
                    aria-pressed={key === day}
                    data-day={key}
                  >
                    <b>{date.getDate()}</b>
                    {list.length > 0 && (
                      <span className={s.mcalDots}>
                        {list.slice(0, 4).map((post) => (
                          <i key={post.id} style={{ background: postStateColor(stateOf(post)) }} />
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={s.jumpDay}>
            <div className={s.jumpDayHead}>
              <div>
                <div className="a-eyebrow">{weekdayName}</div>
                <div className={s.jumpDayTitle}>{dayName}</div>
              </div>
            </div>
            {dayPosts.length > 0 ? (
              <div className={s.jumpList}>
                {dayPosts.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    className={cn(s.jumpRow, post.id === currentPostId && s.on)}
                    onClick={() => {
                      onSelect(post.id);
                      onOpenChange(false);
                    }}
                    data-post={post.id}
                  >
                    <PostThumb url={postCoverUrl(post)} size={44} radius={9} />
                    <span className="a-grow">
                      <span className="a-t1 a-trunc block">{post.title?.trim() || tr("Sem título", "Untitled")}</span>
                      <span className="a-t2">
                        <ChannelGlyph channel={post.channel} size={15} />
                        <span>{clockTime(post.scheduledAt, locale)}</span>
                      </span>
                    </span>
                    <StatusIcon state={stateOf(post)} locale={locale} size={24} />
                  </button>
                ))}
              </div>
            ) : (
              <div className={s.jumpEmpty}>{tr("Nada neste dia", "Nothing on this day")}</div>
            )}
            {onNew && (
              <div className={s.jumpFoot}>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    onNew(day);
                    onOpenChange(false);
                  }}
                  data-action="new-on-day"
                >
                  <Plus />
                  {tr("Nova publicação neste dia", "New post on this day")}
                </Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
