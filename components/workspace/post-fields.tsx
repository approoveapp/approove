"use client";

import { Calendar, Clock } from "lucide-react";
import { CHANNEL_OPTIONS, ChannelGlyph, channelKey } from "@/components/v2/channel";
import { useTr } from "@/components/v2/use-tr";
import { localDateTimeToIso } from "@/lib/post-dates";
import { cn } from "@/lib/utils";
import s from "./workspace.module.css";

export const CAPTION_LIMIT = 2200;

export interface PostDraft {
  title: string;
  /** AAAA-MM-DD, na hora local de quem edita. */
  date: string;
  /** HH:mm */
  time: string;
  channel: string;
  copyText: string;
}

const pad = (value: number) => String(value).padStart(2, "0");

export function draftFromPost(post: { title?: string; scheduledAt: string; channel: string; copyText: string }): PostDraft {
  const date = new Date(post.scheduledAt);
  return {
    title: post.title ?? "",
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
    channel: post.channel,
    copyText: post.copyText,
  };
}

/** ISO com fuso a partir do dia e da hora locais; null se estiver incompleto. */
export function draftScheduledAt(draft: PostDraft): string | null {
  return localDateTimeToIso(`${draft.date}T${draft.time || "00:00"}`);
}

export const captionCount = (text: string) =>
  `${new Intl.NumberFormat("pt-BR").format(text.length)} / ${new Intl.NumberFormat("pt-BR").format(CAPTION_LIMIT)}`;

/** Campos da publicação, iguais ao criar e ao editar. */
export function PostFields({
  draft,
  onChange,
  autoFocusTitle = false,
  captionOptional = false,
}: {
  draft: PostDraft;
  onChange: (draft: PostDraft) => void;
  autoFocusTitle?: boolean;
  captionOptional?: boolean;
}) {
  const { tr } = useTr();
  const set = (patch: Partial<PostDraft>) => onChange({ ...draft, ...patch });
  // Um canal fora da lista (vindo de importação) continua selecionável.
  const known = CHANNEL_OPTIONS.some((option) => channelKey(option) === channelKey(draft.channel) && channelKey(option) !== "other");
  const options = known || !draft.channel.trim() ? [...CHANNEL_OPTIONS] : [...CHANNEL_OPTIONS, draft.channel];

  return (
    <>
      <label className="a-field">
        <span className="a-label">{tr("Título", "Title")}</span>
        <input
          className="a-input"
          value={draft.title}
          onChange={(event) => set({ title: event.target.value })}
          maxLength={300}
          autoFocus={autoFocusTitle}
          data-input="post-title"
        />
      </label>

      <div className="a-field">
        <span className="a-label">{tr("Sai em", "Goes out on")}</span>
        <div className={s.inpRow}>
          <label className="a-input">
            <Calendar size={15} className="flex-none text-[var(--muted-ink)]" />
            <input
              type="date"
              value={draft.date}
              onChange={(event) => set({ date: event.target.value })}
              aria-label={tr("Dia", "Day")}
              data-input="post-date"
            />
          </label>
          <label className="a-input">
            <Clock size={15} className="flex-none text-[var(--muted-ink)]" />
            <input
              type="time"
              value={draft.time}
              onChange={(event) => set({ time: event.target.value })}
              aria-label={tr("Hora", "Time")}
              data-input="post-time"
            />
          </label>
        </div>
      </div>

      <div className="a-field">
        <span className="a-label">{tr("Canal", "Channel")}</span>
        <div className={s.chanSet} role="radiogroup" aria-label={tr("Canal", "Channel")}>
          {options.map((option) => {
            const on = known ? channelKey(option) === channelKey(draft.channel) : option === draft.channel;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={on}
                className={s.chan}
                onClick={() => set({ channel: option })}
                data-channel={option}
              >
                <ChannelGlyph channel={option} size={20} />
                {option}
              </button>
            );
          })}
        </div>
      </div>

      <label className="a-field">
        <span className="a-label">
          {tr("Legenda", "Caption")}
          <span className="opt a-num">
            {draft.copyText.length === 0 && captionOptional ? tr("opcional", "optional") : captionCount(draft.copyText)}
          </span>
        </span>
        <textarea
          className={cn("a-input area", s.capArea)}
          value={draft.copyText}
          onChange={(event) => set({ copyText: event.target.value })}
          maxLength={10000}
          data-input="post-caption"
        />
      </label>
    </>
  );
}
