"use client";

import { useMemo } from "react";
import { Sparkles } from "lucide-react";
import { useTr } from "@/components/v2/use-tr";
import { assignPieces } from "@/lib/import/pieces";
import type { ImportProgressPost } from "@/lib/import/partial";
import { PieceRow } from "./piece-row";
import s from "./import.module.css";

interface FoundPiece {
  id: string;
  date: string;
  title: string;
  formats: string[];
  slots: { channel: string; time: string | null }[];
}

function toPieces(posts: ImportProgressPost[]): FoundPiece[] {
  const ids = assignPieces(posts);
  const pieces = new Map<string, FoundPiece>();
  posts.forEach((post, index) => {
    const piece = pieces.get(ids[index]);
    if (piece) {
      piece.slots.push({ channel: post.channel, time: post.time });
      if (!piece.formats.includes(post.format)) piece.formats.push(post.format);
    } else {
      pieces.set(ids[index], { id: ids[index], date: post.date, title: post.title, formats: [post.format], slots: [{ channel: post.channel, time: post.time }] });
    }
  });
  return [...pieces.values()];
}

/** Line widths of the page being "read"; the highlighted block is what the AI just found. */
const SHEET: Array<{ head: number; lines: number[]; hit?: boolean }> = [
  { head: 55, lines: [92, 78, 85, 60] },
  { head: 42, lines: [88, 70, 94], hit: true },
  { head: 48, lines: [90, 64, 82, 76, 58] },
  { head: 38, lines: [86, 72] },
];

const SHOWN = 5;

/** While the AI reads: the page being scanned and each post as soon as it is identified. */
export function ImportProgress({ posts, fileNames }: { posts: ImportProgressPost[]; fileNames: string[] }) {
  const { tr, locale } = useTr();
  const pieces = useMemo(() => toPieces(posts), [posts]);
  const latest = pieces.slice(-SHOWN);

  return (
    <div className={s.read}>
      <div className={s.readL} aria-hidden="true">
        <div className={s.sheet}>
          {SHEET.map((block, index) => (
            <div key={index} className="contents">
              <div className={s.hd} style={{ width: `${block.head}%`, marginTop: index ? 14 : 0 }} />
              {block.lines.map((width, line) => (
                <div
                  key={line}
                  className={s.ln}
                  style={{ width: `${width}%`, ...(block.hit && { background: "linear-gradient(90deg, var(--purple-soft), var(--blue-soft))" }) }}
                />
              ))}
            </div>
          ))}
          <div className={s.scan} />
        </div>
      </div>

      <div className={s.readR}>
        <div className={s.readHead}>
          <span className={`${s.spark} ${s.sm}`}>
            <Sparkles size={18} aria-hidden="true" />
          </span>
          <div className="a-eyebrow">
            {fileNames.length === 1 ? tr("Lendo 1 arquivo", "Reading 1 file") : tr(`Lendo ${fileNames.length} arquivos`, `Reading ${fileNames.length} files`)}
          </div>
        </div>
        <h1 className={s.hxl} aria-live="polite">
          {posts.length === 0
            ? tr("Montando o calendário", "Building the calendar")
            : posts.length === 1
              ? tr("1 publicação até agora", "1 post so far")
              : tr(`${posts.length} publicações até agora`, `${posts.length} posts so far`)}
        </h1>
        <div className={s.aibar}>
          <i />
        </div>

        {latest.length > 0 && (
          <ul className={s.found}>
            {latest.map((piece) => (
              <li key={piece.id}>
                <PieceRow date={piece.date} title={piece.title} formats={piece.formats} slots={piece.slots} locale={locale} />
              </li>
            ))}
          </ul>
        )}
        <div className={s.sk} style={{ opacity: 0.9, marginTop: latest.length ? 0 : 8 }} aria-hidden="true" />
        <div className={s.sk} style={{ opacity: 0.5 }} aria-hidden="true" />
        {latest.length === 0 && <div className={s.sk} style={{ opacity: 0.25 }} aria-hidden="true" />}

        <p className={s.note}>{tr("Pode fechar: a leitura continua.", "You can close this: the reading continues.")}</p>
      </div>
    </div>
  );
}
