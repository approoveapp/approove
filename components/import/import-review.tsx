"use client";

import { useMemo, useState } from "react";
import { Film, Pencil, SearchX, Sparkles, TriangleAlert, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTr } from "@/components/v2/use-tr";
import {
  IMPORT_CHANNELS,
  IMPORT_FORMATS,
  importFormatLabel,
  unusedMediaNames,
  type ImportFormat,
  type ImportProposalPost,
} from "@/lib/import/proposal";
import { duplicatePostKeys, IMPORT_TIMEZONES } from "@/lib/import/review";
import {
  dayKey,
  groupPieces,
  monthCells,
  monthsOf,
  type Piece,
  type PieceDraft,
} from "@/lib/import/pieces";
import type { SerializedImportJob } from "@/lib/import/jobs";
import { monthLabel, weekdayInitials } from "./format-style";
import { FormatIcon, PieceRow } from "./piece-row";
import s from "./import.module.css";

export interface ImportDraft extends PieceDraft {
  source: ImportProposalPost;
}

const NOTES_PREVIEW = 4;

/** Review before creating: one row per piece, details on demand. Nothing is asked of the person. */
export function ImportReview({
  job,
  drafts,
  onChange,
  timeZone,
  onTimeZone,
}: {
  job: SerializedImportJob;
  drafts: ImportDraft[];
  onChange: (update: (previous: ImportDraft[]) => ImportDraft[]) => void;
  timeZone: string;
  onTimeZone: (zone: string) => void;
}) {
  const { tr, locale } = useTr();
  const [monthChoice, setMonthChoice] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [showAllNotes, setShowAllNotes] = useState(false);

  const pieces = useMemo(() => groupPieces(drafts), [drafts]);
  const months = useMemo(() => monthsOf(pieces), [pieces]);
  const month = months.some((item) => item.key === monthChoice) ? monthChoice! : months[0]?.key;

  const selected = drafts.filter((draft) => draft.include);
  const includedPieces = pieces.filter((piece) => piece.include);
  const duplicateKeys = duplicatePostKeys(selected);
  const unusedMedia = unusedMediaNames(job.media, selected);
  const mediaByName = new Map(job.media.map((item) => [item.name, item]));
  const notes = job.proposal?.warnings ?? [];
  const visibleNotes = showAllNotes || notes.length <= NOTES_PREVIEW + 1 ? notes : notes.slice(0, NOTES_PREVIEW);

  const channelCounts = IMPORT_CHANNELS.map((channel) => [channel, selected.filter((draft) => draft.channel === channel).length] as const).filter(
    ([, count]) => count > 0
  );
  const channelSentence = channelCounts.map(([channel, count]) => tr(`${count} no ${channel}`, `${count} on ${channel}`));
  const joined =
    channelSentence.length > 1
      ? `${channelSentence.slice(0, -1).join(", ")} ${tr("e", "and")} ${channelSentence.at(-1)}`
      : channelSentence[0] ?? "";

  const updateDraft = (key: string, patch: Partial<ImportDraft>) =>
    onChange((previous) => previous.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)));
  const updatePiece = (id: string, patch: (draft: ImportDraft) => Partial<ImportDraft>) =>
    onChange((previous) => previous.map((draft) => (draft.piece === id ? { ...draft, ...patch(draft) } : draft)));

  if (drafts.length === 0) {
    return (
      <div className={s.fin}>
        <span className={s.failIc} style={{ background: "var(--amber-soft)", color: "var(--amber-ink)" }}>
          <SearchX size={24} aria-hidden="true" />
        </span>
        <h1 className={s.hxl}>{tr("Nenhuma publicação encontrada", "No posts found")}</h1>
        <p className={s.finText}>
          {tr(
            "A IA não achou datas de publicação nesses arquivos. Descarte e envie o planejamento do mês.",
            "The AI found no post dates in these files. Discard and upload the month's plan."
          )}
        </p>
      </div>
    );
  }

  const monthPieces = pieces.filter((piece) => piece.date.startsWith(month ?? ""));
  const byDay = new Map<string, Piece<ImportDraft>[]>();
  for (const piece of monthPieces) if (piece.include) byDay.set(piece.date, [...(byDay.get(piece.date) ?? []), piece]);
  const formatCounts = IMPORT_FORMATS.map((format) => [format, selected.filter((draft) => draft.format === format).length] as const).filter(
    ([, count]) => count > 0
  );
  const where =
    months.length === 1
      ? tr(`em ${monthLabel(months[0].key, locale).toLowerCase()}`, `in ${monthLabel(months[0].key, locale)}`)
      : tr(`em ${months.length} meses`, `across ${months.length} months`);

  return (
    <div className={s.conf}>
      <div className={s.confHead}>
        <div>
          <h1 className={s.hxl} aria-live="polite">
            {selected.length === 1 ? tr("1 publicação", "1 post") : tr(`${selected.length} publicações`, `${selected.length} posts`)} {where}
          </h1>
          <p className={s.lede}>
            {includedPieces.length === 1 ? tr("1 peça", "1 piece") : tr(`${includedPieces.length} peças`, `${includedPieces.length} pieces`)}
            {joined && `: ${joined}`}.
          </p>
        </div>
        {months.length > 1 && (
          <div role="group" aria-label={tr("Mês", "Month")} className="a-seg">
            {months.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={item.key === month}
                onClick={() => {
                  setMonthChoice(item.key);
                  setEditing(null);
                }}
              >
                {monthLabel(item.key, locale)}
                <span className="n a-num">{item.count}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {duplicateKeys.size > 0 && (
        <div role="alert" className="a-banner warn items-center">
          <TriangleAlert size={16} className="shrink-0" aria-hidden="true" />
          <span>
            {tr(
              `${duplicateKeys.size} publicações parecem repetidas. Elas estão marcadas na lista: tire as que não quer criar.`,
              `${duplicateKeys.size} posts look repeated. They are marked in the list: remove the ones you do not want to create.`
            )}
          </span>
        </div>
      )}

      <div className={s.cgrid}>
        <aside className={s.aside}>
          {month && (
            <section aria-label={monthLabel(month, locale, true)} className={`${s.card} ${s.pad}`}>
              <h2 className={s.cardT}>{monthLabel(month, locale, true)}</h2>
              <div className={s.mc}>
                {weekdayInitials(locale).map((day, index) => (
                  <span key={`${day}-${index}`} className={s.mcH}>{day.charAt(0)}</span>
                ))}
                {monthCells(month).map((day, index) => {
                  if (!day) return <span key={`blank-${index}`} />;
                  const found = byDay.get(dayKey(month, day)) ?? [];
                  return (
                    <span key={day} className={s.mcD} data-has={found.length > 0}>
                      {day}
                      {found.length > 0 && (
                        <span aria-hidden="true">
                          {found.slice(0, 3).map((piece) => (
                            <i key={piece.id} />
                          ))}
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            </section>
          )}

          {formatCounts.length > 0 && (
            <section aria-label={tr("Formatos", "Formats")} className={`${s.card} ${s.counts}`}>
              {formatCounts.map(([format, count]) => (
                <div key={format}>
                  <FormatIcon format={format} />
                  <span>{importFormatLabel(format, locale)}</span>
                  <b>{count}</b>
                </div>
              ))}
            </section>
          )}

          {notes.length > 0 && (
            <section aria-label={tr("A IA notou", "The AI noticed")} className={`${s.card} ${s.pad}`}>
              <h2 className={s.cardT}>
                <Sparkles size={15} aria-hidden="true" />
                {tr("A IA notou", "The AI noticed")}
              </h2>
              <ul className={s.notes}>
                {visibleNotes.map((note, index) => (
                  <li key={index}>{note}</li>
                ))}
              </ul>
              {notes.length > NOTES_PREVIEW + 1 && (
                <button type="button" aria-expanded={showAllNotes} onClick={() => setShowAllNotes((value) => !value)} className={s.more}>
                  {showAllNotes ? tr("Mostrar menos", "Show less") : tr(`Ver as ${notes.length} observações`, `See all ${notes.length} notes`)}
                </button>
              )}
            </section>
          )}

          {unusedMedia.length > 0 && (
            <section className={`${s.card} ${s.pad}`}>
              <h2 className={s.cardT}>
                {unusedMedia.length === 1 ? tr("1 arte sem publicação", "1 creative without a post") : tr(`${unusedMedia.length} artes sem publicação`, `${unusedMedia.length} creatives without a post`)}
              </h2>
              <p className="break-words text-[13px] text-[var(--muted-ink)]">{unusedMedia.join(", ")}</p>
            </section>
          )}

          <label className={s.tz}>
            {tr("Horários no fuso", "Times in time zone")}
            <select aria-label={tr("Fuso dos horários", "Time zone")} value={timeZone} onChange={(event) => onTimeZone(event.target.value)} className={s.select}>
              {IMPORT_TIMEZONES.map((zone) => (
                <option key={zone} value={zone}>{zone}</option>
              ))}
            </select>
          </label>
        </aside>

        <ul aria-label={tr("Peças do mês", "Pieces of the month")} className={`${s.card} ${s.list}`}>
          {monthPieces.map((piece) => {
            const head = piece.drafts[0];
            const shown = piece.drafts.filter((draft) => draft.include);
            const duplicate = piece.drafts.some((draft) => duplicateKeys.has(draft.key));
            const open = editing === piece.id;
            const flags = [duplicate && tr("Possível repetição", "Possible repeat"), head.source.dateIsSuggested && tr("Data sugerida pela IA", "Date suggested by the AI")].filter(Boolean);
            return (
              <li key={piece.id} className={s.item} data-off={!piece.include} data-open={open}>
                <PieceRow
                  date={piece.date}
                  title={head.title.trim() || tr("Sem título", "Untitled")}
                  locale={locale}
                  formats={[...new Set((shown.length ? shown : piece.drafts).map((draft) => draft.format))]}
                  slots={shown.map((draft) => ({ channel: draft.channel, time: draft.scheduledLocal.slice(11, 16) }))}
                  flag={
                    !piece.include ? (
                      <span className={s.flag} style={{ color: "var(--muted-ink)" }}>{tr("Fora da importação", "Left out")}</span>
                    ) : flags.length > 0 ? (
                      <span className={s.flag}>
                        <TriangleAlert size={12} aria-hidden="true" />
                        {flags.join(" · ")}
                      </span>
                    ) : undefined
                  }
                >
                  <button
                    type="button"
                    className="a-icon-btn lg"
                    aria-expanded={open}
                    aria-label={
                      open
                        ? tr(`Fechar edição de ${head.title || "peça"}`, `Close editing ${head.title || "piece"}`)
                        : tr(`Editar ${head.title || "peça"}`, `Edit ${head.title || "piece"}`)
                    }
                    onClick={() => setEditing(open ? null : piece.id)}
                  >
                    {open ? <X size={16} /> : <Pencil size={15} />}
                  </button>
                </PieceRow>

                {open && (
                  <div className={s.edit}>
                    <div className={s.editRow}>
                      <label className="a-field flex-[3_1_260px]">
                        <span className="a-label">{tr("Título", "Title")}</span>
                        <input className="a-input" value={head.title} maxLength={300} onChange={(event) => updatePiece(piece.id, () => ({ title: event.target.value }))} />
                      </label>
                      <label className="a-field">
                        <span className="a-label">{tr("Data", "Date")}</span>
                        <input
                          type="date"
                          className="a-input w-auto"
                          value={piece.date}
                          onChange={(event) => {
                            const date = event.target.value;
                            if (/^\d{4}-\d{2}-\d{2}$/.test(date)) updatePiece(piece.id, (draft) => ({ scheduledLocal: `${date}${draft.scheduledLocal.slice(10)}` }));
                          }}
                        />
                      </label>
                    </div>

                    <fieldset className="a-field">
                      <legend className="a-label mb-1.5">{tr("Canais, formatos e horários", "Channels, formats and times")}</legend>
                      {piece.drafts.map((draft) => (
                        <div key={draft.key} className={s.chRow}>
                          <input
                            type="checkbox"
                            className={s.cb}
                            checked={draft.include}
                            aria-label={tr(`Criar no ${draft.channel}`, `Create on ${draft.channel}`)}
                            onChange={(event) => updateDraft(draft.key, { include: event.target.checked })}
                          />
                          <select aria-label={tr("Canal", "Channel")} value={draft.channel} onChange={(event) => updateDraft(draft.key, { channel: event.target.value })} className={s.select}>
                            {IMPORT_CHANNELS.map((channel) => (
                              <option key={channel} value={channel}>{channel}</option>
                            ))}
                          </select>
                          <select
                            aria-label={tr(`Formato no ${draft.channel}`, `Format on ${draft.channel}`)}
                            value={draft.format}
                            onChange={(event) => updateDraft(draft.key, { format: event.target.value as ImportFormat })}
                            className={s.select}
                          >
                            {IMPORT_FORMATS.map((format) => (
                              <option key={format} value={format}>{importFormatLabel(format, locale)}</option>
                            ))}
                          </select>
                          <input
                            type="time"
                            aria-label={tr(`Horário no ${draft.channel}`, `Time on ${draft.channel}`)}
                            value={draft.scheduledLocal.slice(11, 16)}
                            onChange={(event) => {
                              if (/^\d{2}:\d{2}$/.test(event.target.value)) {
                                updateDraft(draft.key, { scheduledLocal: `${draft.scheduledLocal.slice(0, 10)}T${event.target.value}` });
                              }
                            }}
                            className={`${s.select} w-[7.5rem]`}
                          />
                        </div>
                      ))}
                    </fieldset>

                    <label className="a-field">
                      <span className="a-label">{tr("Legenda", "Caption")}</span>
                      <textarea
                        value={head.copyText}
                        rows={3}
                        maxLength={10000}
                        placeholder={tr("Sem legenda no arquivo. O time escreve depois.", "No caption in the file. The team writes it later.")}
                        onChange={(event) => updatePiece(piece.id, () => ({ copyText: event.target.value }))}
                        className={s.area}
                      />
                    </label>

                    {job.media.length > 0 && (
                      <div className="a-field">
                        <span className="a-label">{tr("Artes", "Creatives")}</span>
                        {head.media.length > 0 && (
                          <div className={s.medias}>
                            {head.media.map((name, index) => {
                              const item = mediaByName.get(name);
                              if (!item) return null;
                              return (
                                <div key={name} className={s.media} title={name}>
                                  <div className={s.mediaBox}>
                                    {item.mediaType === "video" ? (
                                      <>
                                        <video src={item.url} muted preload="metadata" />
                                        <Film className="absolute bottom-1 left-1 h-4 w-4 text-white drop-shadow" />
                                      </>
                                    ) : (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img src={item.url} alt={name} />
                                    )}
                                    {head.media.length > 1 && <span className={s.mediaN}>{index + 1}</span>}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => updatePiece(piece.id, (draft) => ({ media: draft.media.filter((other) => other !== name) }))}
                                    className={s.mediaX}
                                    aria-label={tr(`Tirar ${name} desta peça`, `Remove ${name} from this piece`)}
                                  >
                                    <X size={12} />
                                  </button>
                                  <p className={s.mediaName}>{name}</p>
                                  {index > 0 && (
                                    <button
                                      type="button"
                                      className={s.mediaMove}
                                      aria-label={tr(`Mover ${name} antes`, `Move ${name} earlier`)}
                                      onClick={() =>
                                        updatePiece(piece.id, (draft) => {
                                          const media = [...draft.media];
                                          const at = media.indexOf(name);
                                          if (at > 0) [media[at - 1], media[at]] = [media[at], media[at - 1]];
                                          return { media };
                                        })
                                      }
                                    >
                                      {tr("Mover antes", "Move earlier")}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {job.media.some((item) => !head.media.includes(item.name)) && (
                          <select
                            aria-label={tr("Adicionar arte enviada", "Add an uploaded creative")}
                            value=""
                            onChange={(event) => {
                              const name = event.target.value;
                              if (name) updatePiece(piece.id, (draft) => ({ media: [...draft.media, name], textOnly: false }));
                            }}
                            className={`${s.select} self-start`}
                          >
                            <option value="">{tr("Adicionar arte enviada...", "Add an uploaded creative...")}</option>
                            {job.media.filter((item) => !head.media.includes(item.name)).map((item) => (
                              <option key={item.name} value={item.name}>{item.name}</option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}

                    {head.media.length === 0 && (
                      <label className={s.checkLine}>
                        <input type="checkbox" className={s.cb} checked={head.textOnly} onChange={(event) => updatePiece(piece.id, () => ({ textOnly: event.target.checked }))} />
                        {tr("Publicação só de texto (dispensa arte)", "Text-only post (no creative needed)")}
                      </label>
                    )}

                    <div className={s.editFoot}>
                      <Button type="button" variant={piece.include ? "destructive" : "outline"} onClick={() => updatePiece(piece.id, () => ({ include: !piece.include }))}>
                        {piece.include ? (
                          <>
                            <X /> {tr("Tirar da importação", "Leave out of the import")}
                          </>
                        ) : (
                          <>
                            <Undo2 /> {tr("Voltar para a importação", "Bring back into the import")}
                          </>
                        )}
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                        {tr("Pronto", "Done")}
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
