"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Check, MessageCircle } from "lucide-react";
import { UserAvatar } from "@/components/v2/avatars";
import { useTr } from "@/components/v2/use-tr";
import { resolveVersionSlides } from "@/lib/attachment-slides";
import { timeAgo } from "@/lib/format-dates";
import { cn } from "@/lib/utils";
import type { AnnotationPin, Comment, Post } from "./post-slide";
import { getAttachmentTypeLabel } from "./post-slide";
import s from "@/components/workspace/workspace.module.css";

export interface ThreadPin {
  pin: AnnotationPin;
  /** Número do pin aberto dentro do slide, igual ao que aparece na arte. */
  number: number | null;
  attachmentIndex: number;
  slideIndex: number;
  /** "Slide 3", ou o nome da peça quando ela tem uma imagem só. */
  where: string;
}

/** Pins da versão atual de cada peça, na ordem em que foram marcados. */
export function collectThreadPins(post: Post, locale: "pt-BR" | "en"): ThreadPin[] {
  const list: ThreadPin[] = [];
  (post.attachments ?? []).forEach((attachment, attachmentIndex) => {
    const version = attachment.versions[attachment.versions.length - 1];
    if (!version) return;
    const slides = resolveVersionSlides(version);
    slides.forEach((slide, slideIndex) => {
      const seen = new Set<string>();
      const pins = slide.pins.filter((pin) => (seen.has(pin.id) ? false : (seen.add(pin.id), true)));
      const open = pins.filter((pin) => !pin.resolved);
      for (const pin of pins) {
        const openIndex = open.findIndex((item) => item.id === pin.id);
        list.push({
          pin,
          number: openIndex >= 0 ? openIndex + 1 : null,
          attachmentIndex,
          slideIndex,
          where:
            slides.length > 1
              ? `Slide ${slideIndex + 1}`
              : attachment.label || getAttachmentTypeLabel(attachment.type, locale),
        });
      }
    });
  });
  return list.sort((a, b) => new Date(a.pin.createdAt).getTime() - new Date(b.pin.createdAt).getTime());
}

interface CommentThreadProps {
  comments: Comment[];
  pins?: ThreadPin[];
  /** De que lado está quem lê: os comentários do próprio lado sem nome viram "Você". */
  viewer: "agency" | "client";
  viewerName?: string | null;
  agencyName?: string;
  clientName?: string;
  onOpenPin?: (pin: ThreadPin) => void;
}

type Entry =
  | { kind: "comment"; at: string; comment: Comment }
  | { kind: "pin"; at: string; item: ThreadPin };

/** Conversa da publicação: comentários e pins da arte na mesma linha do tempo. */
export function CommentThread({ comments, pins = [], viewer, viewerName, agencyName, clientName, onOpenPin }: CommentThreadProps) {
  const { tr, locale } = useTr();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), [comments.length, pins.length]);

  const entries: Entry[] = [
    ...comments.map((comment) => ({ kind: "comment" as const, at: comment.createdAt, comment })),
    ...pins.map((item) => ({ kind: "pin" as const, at: item.pin.createdAt, item })),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  const nameOf = (author: "agency" | "client", authorName?: string | null) => {
    const name = authorName?.trim();
    if (author === viewer && viewer === "client" && (!name || name === viewerName)) return tr("Você", "You");
    if (author === "agency") {
      if (viewer === "client" && name && agencyName) return tr(`${name}, da ${agencyName}`, `${name}, from ${agencyName}`);
      return name || agencyName || tr("Agência", "Agency");
    }
    return name || clientName || tr("Cliente", "Client");
  };

  if (entries.length === 0) {
    return (
      <div className={s.thread} data-component="comment-thread">
        <div className={s.emptyC}>
          <MessageCircle size={22} />
          <span>{tr("Nenhum comentário ainda", "No comments yet")}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={s.thread} data-component="comment-thread">
      {entries.map((entry) => {
        const author = entry.kind === "comment" ? entry.comment.author : entry.item.pin.author;
        const authorName = entry.kind === "comment" ? entry.comment.authorName : entry.item.pin.authorName;
        const name = nameOf(author, authorName);
        const text = entry.kind === "comment" ? entry.comment.text : entry.item.pin.text;
        const resolved = entry.kind === "pin" && entry.item.pin.resolved;
        return (
          <div
            key={`${entry.kind}-${entry.kind === "comment" ? entry.comment.id : entry.item.pin.id}`}
            className={s.cm}
            data-author={author}
            data-kind={entry.kind}
          >
            <UserAvatar name={authorName?.trim() || (author === "agency" ? agencyName || "A" : clientName || "C")} size={28} />
            <div className={s.cmBody}>
              <div className={s.cmMeta}>
                <b>{name}</b>
                <span>{now ? timeAgo(entry.at, locale, now) : ""}</span>
              </div>
              <p className={cn(s.cmText, resolved && s.resolved)}>{text}</p>
              {entry.kind === "pin" && (
                <button type="button" className={s.cmRef} onClick={() => onOpenPin?.(entry.item)}>
                  <span className={cn("a-pin sm", resolved && "done")}>
                    {resolved ? <Check size={11} strokeWidth={3} /> : entry.item.number}
                  </span>
                  {entry.item.where}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Caixa de comentário. Enter envia; Shift+Enter quebra a linha. */
export function CommentComposer({
  onSubmit,
  placeholder,
  value,
  onChange,
  bare = false,
}: {
  onSubmit: (text: string) => Promise<boolean> | boolean | void;
  placeholder?: string;
  /** Com `value`/`onChange`, quem usa guarda o rascunho (a revisão do cliente manda junto com o ajuste). */
  value?: string;
  onChange?: (value: string) => void;
  /** Sem a moldura do rodapé: para caber dentro de outra barra. */
  bare?: boolean;
}) {
  const { tr } = useTr();
  const [inner, setInner] = useState("");
  const [sending, setSending] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const text = value ?? inner;
  const setText = onChange ?? setInner;

  const submit = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      const ok = await onSubmit(trimmed);
      if (ok !== false) setText("");
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 120)}px`;
  }, [text]);

  const box = (
    <form
      className={s.cbox}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      data-section="new-comment-form"
    >
      <textarea
        ref={ref}
        rows={1}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            void submit();
          }
        }}
        placeholder={placeholder ?? tr("Escreva um comentário…", "Write a comment…")}
        data-input="comment-text"
      />
      <button type="submit" className={s.send} disabled={!text.trim() || sending} aria-label={tr("Enviar", "Send")} data-action="submit-comment">
        <ArrowUp size={15} strokeWidth={2.4} />
      </button>
    </form>
  );

  return bare ? box : <div className={s.composer}>{box}</div>;
}
