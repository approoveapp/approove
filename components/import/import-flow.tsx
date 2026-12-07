"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, Check, FilePlus2, FileUp, Film, ImageIcon, Images, Loader2, Sparkles, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClientAvatar } from "@/components/v2/avatars";
import { useTr } from "@/components/v2/use-tr";
import { buildImportNote, MAX_IMPORT_MEDIA, proposalLocalDateTime, type ImportMedia, type ImportProposalPost } from "@/lib/import/proposal";
import { DEFAULT_IMPORT_TIMEZONE, hasSourceTime, importDateTimeToIso, repeatedMediaNames } from "@/lib/import/review";
import { assignPieces } from "@/lib/import/pieces";
import type { SerializedImportJob } from "@/lib/import/jobs";
import { ImportProgress } from "./import-progress";
import { ImportReview, type ImportDraft } from "./import-review";
import { monthLabel, weekdayInitials } from "./format-style";
import { dayKey, monthCells } from "@/lib/import/pieces";
import s from "./import.module.css";

const ACCEPT =
  ".pdf,.docx,.xlsx,.csv,.tsv,.txt,.md,image/jpeg,image/png,image/gif,image/webp,video/mp4,video/quicktime";
/** Documentos vão juntos num pedido; cada mídia vai num pedido próprio (teto de 4,5 MB na Vercel). */
const MAX_DOCS_BYTES = 4 * 1024 * 1024;
const MAX_DOCS = 10;
const MAX_MEDIA_BYTES = 4 * 1024 * 1024;
const MAX_POSTS = 200;
/** Curto o bastante para as publicações aparecerem no calendário enquanto a IA lê. */
const POLL_MS = 1500;

type Phase = "loading" | "upload" | "processing" | "review" | "failed" | "done";

/** What was just created, kept for the closing screen and handed to the page when it closes. */
interface Created {
  created: number;
  firstDate: string | null;
  /** YYYY-MM-DD of every post created. */
  dates: string[];
}

interface Quota {
  used: number;
  limit: number | null;
}

export interface ImportFlowProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientSlug: string;
  clientName: string;
  /** Files dropped on the client page before the flow opened. */
  initialFiles?: File[];
  /** `firstDate` (YYYY-MM-DD) lets the page open the calendar on the first created post. */
  onImported: (result: { created: number; firstDate: string | null }) => void;
}

function toDrafts(posts: ImportProposalPost[], media: ImportMedia[]): ImportDraft[] {
  const known = new Set(media.map((item) => item.name));
  // Nome que não está entre as mídias enviadas é descartado aqui; o servidor recusaria.
  const cleaned = posts.map((post) => ({ ...post, media: post.media.filter((name) => known.has(name)) }));
  const pieces = assignPieces(cleaned);
  return cleaned.map((post, index) => ({
    key: `${index}`,
    piece: pieces[index],
    include: true,
    scheduledLocal: proposalLocalDateTime(post),
    channel: post.channel,
    title: post.title,
    copyText: post.copyText,
    format: post.format,
    textOnly: false,
    media: post.media,
    source: posts[index],
  }));
}

function isMediaFile(file: File) {
  return /^(image|video)\//.test(file.type) || /\.(jpe?g|png|gif|webp|mp4|mov)$/i.test(file.name);
}

function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function readError(res: Response, fallback: string) {
  const data = await res.json().catch(() => ({}));
  return typeof data.error === "string" ? data.error : fallback;
}

function Stepper({ current, labels }: { current: number; labels: string[] }) {
  return (
    <ol className={s.stepper}>
      {labels.map((label, index) => {
        const state = index < current ? "done" : index === current ? "on" : "todo";
        return (
          <li key={label} className="contents" aria-current={index === current ? "step" : undefined}>
            {index > 0 && <span aria-hidden="true" className={s.stl} data-done={index <= current} />}
            <span className={s.st} data-state={state}>
              <i aria-hidden="true">
                {state === "done" ? <Check size={13} strokeWidth={2.8} /> : state === "on" && index === 0 ? <Sparkles size={13} strokeWidth={2.2} /> : index + 1}
              </i>
              {/* Em telas estreitas só a etapa atual mostra o nome; as outras ficam no número. */}
              <span>{label}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Full-screen import: upload the plan, watch the calendar fill in, check it, create the posts. */
export function ImportFlow({ open, onOpenChange, clientSlug, clientName, initialFiles, onImported }: ImportFlowProps) {
  const { tr, locale } = useTr();
  const docInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const reviewedJobId = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [timeZone, setTimeZone] = useState(DEFAULT_IMPORT_TIMEZONE);
  const [phase, setPhase] = useState<Phase>("loading");
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [job, setJob] = useState<SerializedImportJob | null>(null);
  const [drafts, setDrafts] = useState<ImportDraft[]>([]);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [configured, setConfigured] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Created | null>(null);

  const applyJob = useCallback((next: SerializedImportJob) => {
    setJob(next);
    if (next.status === "processing" || next.status === "committing") {
      setPhase("processing");
    } else if (next.status === "review" && next.proposal) {
      // Fechar e reabrir nesta aba não deve apagar a revisão já feita.
      if (reviewedJobId.current !== next.id) {
        setDrafts(toDrafts(next.proposal.posts, next.media));
        reviewedJobId.current = next.id;
      }
      setPhase("review");
    } else {
      setError(next.error ?? tr("A importação falhou. Tente de novo.", "The import failed. Try again."));
      setPhase("failed");
    }
  }, [tr]);

  const addFiles = useCallback((list: FileList | File[]) => {
    const incoming = Array.from(list).filter((file) => file.size > 0);
    setFiles((previous) => {
      const names = new Set(previous.map((file) => `${file.name}:${file.size}`));
      return [...previous, ...incoming.filter((file) => {
        const key = `${file.name}:${file.size}`;
        if (names.has(key)) return false;
        names.add(key);
        return true;
      })];
    });
    setError(null);
  }, []);

  // Ao abrir: retoma uma importação em andamento ou aguardando conferência.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setPhase("loading");
    setError(null);

    (async () => {
      try {
        const res = await fetch(`/api/clients/${clientSlug}/imports`);
        if (!res.ok) throw new Error(await readError(res, tr("Erro ao carregar importação", "Error loading the import")));
        const data = await res.json();
        if (cancelled) return;
        setQuota(data.quota);
        setConfigured(data.configured !== false);
        if (data.job) applyJob(data.job);
        else setPhase("upload");
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : tr("Erro ao carregar importação", "Error loading the import"));
        setPhase("upload");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, clientSlug, applyJob, tr]);

  useEffect(() => {
    if (open && initialFiles?.length) addFiles(initialFiles);
  }, [open, initialFiles, addFiles]);

  // Each step starts at its top: the reading screen scrolls along with the calendar.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [phase]);

  const jobId = job?.id;
  useEffect(() => {
    if (!open || phase !== "processing" || !jobId) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/imports/${jobId}`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        setError(null);
        // Still reading: only the posts found so far change.
        if (data.job.status === "processing") setJob(data.job);
        else applyJob(data.job);
      } catch {
        setError(tr("Não conseguimos atualizar o andamento. Tentaremos novamente; não reenvie os arquivos.", "We couldn't update the progress. We'll keep trying; don't upload the files again."));
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [open, phase, jobId, applyJob, tr]);

  const docs = files.filter((file) => !isMediaFile(file));
  const mediaFiles = files.filter(isMediaFile);
  const docsSize = docs.reduce((sum, file) => sum + file.size, 0);
  const oversizedMedia = mediaFiles.filter((file) => file.size > MAX_MEDIA_BYTES);
  const repeatedNames = repeatedMediaNames(mediaFiles.map((file) => file.name.slice(0, 200)));
  const filesProblem =
    repeatedNames.length > 0
      ? tr(
          `Há artes com o mesmo nome: ${repeatedNames.join(", ")}. Renomeie antes de enviar.`,
          `Some creatives have the same name: ${repeatedNames.join(", ")}. Rename them before uploading.`
        )
      : docsSize > MAX_DOCS_BYTES
        ? tr(
            `Os documentos somam ${formatSize(docsSize)} e o máximo é 4 MB. Divida em duas importações ou envie um PDF menor.`,
            `The documents add up to ${formatSize(docsSize)} and the maximum is 4 MB. Split them into two imports or upload a smaller PDF.`
          )
        : docs.length > MAX_DOCS
          ? tr(`Máximo de ${MAX_DOCS} documentos por importação.`, `Maximum of ${MAX_DOCS} documents per import.`)
          : mediaFiles.length > MAX_IMPORT_MEDIA
            ? tr(`Máximo de ${MAX_IMPORT_MEDIA} artes por importação.`, `Maximum of ${MAX_IMPORT_MEDIA} creatives per import.`)
            : oversizedMedia.length > 0
              ? tr(
                  "Há artes acima de 4 MB (marcadas). Comprima ou tire daqui e anexe depois na publicação.",
                  "Some creatives are over 4 MB (marked). Compress them, or remove them here and attach them to the post later."
                )
              : null;
  const quotaReached = quota?.limit != null && quota.used >= quota.limit;

  const startImport = async () => {
    setBusy(true);
    setError(null);
    try {
      // Artes primeiro, uma por vez: o pedido da importação leva só as URLs.
      const uploaded: ImportMedia[] = [];
      for (const [index, file] of mediaFiles.entries()) {
        setProgress(tr(`Enviando artes (${index + 1} de ${mediaFiles.length})...`, `Uploading creatives (${index + 1} of ${mediaFiles.length})...`));
        const body = new FormData();
        body.append("file", file);
        const res = await fetch(`/api/clients/${clientSlug}/imports/media`, { method: "POST", body });
        if (!res.ok) throw new Error(await readError(res, tr(`Erro ao enviar "${file.name}"`, `Error uploading "${file.name}"`)));
        uploaded.push((await res.json()).media);
      }

      setProgress(tr("Enviando...", "Uploading..."));
      const formData = new FormData();
      docs.forEach((file) => formData.append("files", file));
      formData.append("media", JSON.stringify(uploaded));
      const res = await fetch(`/api/clients/${clientSlug}/imports`, { method: "POST", body: formData });
      if (!res.ok) throw new Error(await readError(res, tr("Erro ao iniciar importação", "Error starting the import")));
      const data = await res.json();
      setQuota((previous) => (previous ? { ...previous, used: previous.used + 1 } : previous));
      applyJob(data.job);
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Erro ao iniciar importação", "Error starting the import"));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const selected = drafts.filter((draft) => draft.include);
  const overPostLimit = selected.length > MAX_POSTS;
  // Why "Create" is disabled, shown next to the button.
  const commitBlocker =
    selected.length === 0
      ? tr("Nenhuma publicação selecionada.", "No posts selected.")
      : overPostLimit
        ? tr(`O máximo é ${MAX_POSTS} publicações por importação. Tire algumas peças.`, `The maximum is ${MAX_POSTS} posts per import. Leave some pieces out.`)
        : null;

  const resetAndClose = () => {
    reviewedJobId.current = null;
    setFiles([]);
    setJob(null);
    setDrafts([]);
    setError(null);
    setDone(null);
    onOpenChange(false);
  };

  /** The posts exist by now: leaving the closing screen by any door tells the page. */
  const finish = (result: Created) => {
    resetAndClose();
    onImported({ created: result.created, firstDate: result.firstDate });
  };

  const showDone = (result: Created) => {
    reviewedJobId.current = null;
    setJob(null);
    setDrafts([]);
    setFiles([]);
    setDone(result);
    setPhase("done");
  };

  const commit = async () => {
    if (!job || commitBlocker) return;
    const invalid = selected.find((draft) => !importDateTimeToIso(draft.scheduledLocal, timeZone));
    if (invalid) {
      setError(tr(
        `Confira a data e o horário de "${invalid.title || "publicação sem título"}". Horários na virada do horário de verão precisam de ajuste.`,
        `Check the date and time of "${invalid.title || "untitled post"}". Times on a daylight saving change need adjusting.`
      ));
      return;
    }

    setBusy(true);
    setError(null);
    const dates = selected.map((draft) => draft.scheduledLocal.slice(0, 10)).sort();
    const result: Created = { created: selected.length, firstDate: dates[0] ?? null, dates };
    try {
      const res = await fetch(`/api/imports/${job.id}/commit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          posts: selected.map((draft) => ({
            sourceIndex: Number(draft.key),
            scheduledAt: importDateTimeToIso(draft.scheduledLocal, timeZone)!,
            channel: draft.channel,
            format: draft.format,
            title: draft.title,
            copyText: draft.copyText,
            textOnly: draft.textOnly,
            handoffNote: buildImportNote({ ...draft.source, format: draft.format, notes: [
              draft.source.notes,
              !hasSourceTime(draft.source.time) && tr(
                `Sem horário na fonte; criada às ${draft.scheduledLocal.slice(11)} (${timeZone}).`,
                `No time in the source; created at ${draft.scheduledLocal.slice(11)} (${timeZone}).`
              ),
              draft.textOnly && tr("Publicação só de texto, sem arte por decisão na revisão.", "Text-only post, no creative by decision during review."),
            ].filter(Boolean).join(" · ") }, locale),
            media: draft.media,
          })),
        }),
      });
      if (!res.ok) throw new Error(await readError(res, tr("Erro ao criar publicações", "Error creating posts")));
      showDone(result);
    } catch (err) {
      // A lost response does not mean the transaction failed. Reconcile before retrying.
      const current = await fetch(`/api/imports/${job.id}`).then((res) => (res.ok ? res.json() : null)).catch(() => null);
      if (current?.job?.status === "committed") {
        showDone({ ...result, created: current.job.postsCreated ?? result.created });
      } else setError(err instanceof Error ? err.message : tr("Erro ao criar publicações", "Error creating posts"));
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    if (!job) return;
    if (!window.confirm(tr("Descartar esta importação? A cota do mês continua usada.", "Discard this import? It still counts toward this month's quota."))) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/imports/${job.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await readError(res, tr("Não foi possível descartar a importação.", "Could not discard the import.")));
      reviewedJobId.current = null;
      setJob(null);
      setDrafts([]);
      setError(null);
      setPhase("upload");
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Erro ao descartar importação", "Error discarding the import"));
    } finally {
      setBusy(false);
    }
  };

  const step = phase === "done" ? 3 : phase === "review" ? 1 : 0;
  const fileRow = (file: File) => {
    const media = isMediaFile(file);
    const video = media && (file.type.startsWith("video/") || /\.(mp4|mov)$/i.test(file.name));
    const tooBig = media && file.size > MAX_MEDIA_BYTES;
    const extension = (file.name.split(".").pop() ?? "").slice(0, 4).toUpperCase();
    return (
      <li key={`${file.name}:${file.size}`} className={s.filec} data-bad={tooBig}>
        <span aria-hidden="true" className={`${s.ftype} ${media ? s.media : ""}`}>
          {media ? video ? <Film size={18} /> : <ImageIcon size={18} /> : extension}
        </span>
        <span className="a-grow">
          <strong className={`${s.fname} block`} title={file.name}>{file.name}</strong>
          <span className={`${s.fmeta} block`} data-bad={tooBig}>
            {formatSize(file.size)}
            {tooBig && tr(" · acima de 4 MB", " · over 4 MB")}
          </span>
        </span>
        <button
          type="button"
          className="a-icon-btn lg"
          onClick={() => setFiles((previous) => previous.filter((other) => other !== file))}
          aria-label={tr(`Remover ${file.name}`, `Remove ${file.name}`)}
        >
          <X size={16} />
        </button>
      </li>
    );
  };

  const doneMonths = done ? [...new Set(done.dates.map((date) => date.slice(0, 7)))] : [];
  const doneMonth = doneMonths[0];
  const doneCount = (month: string) => done?.dates.filter((date) => date.startsWith(month)).length ?? 0;
  const doneParts = doneMonths.map((month) => tr(`${doneCount(month)} em ${monthLabel(month, locale).toLowerCase()}`, `${doneCount(month)} in ${monthLabel(month, locale)}`));

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(value) => {
        if (busy) return;
        if (!value && phase === "done" && done) finish(done);
        else onOpenChange(value);
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          // Focus the screen itself: a ring on "back" would be the first thing people see.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          className={`${s.iw} data-[state=open]:animate-in data-[state=open]:fade-in-0`}
          onDragOver={(event) => {
            if (phase !== "upload") return;
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            if (phase !== "upload") return;
            event.preventDefault();
            setDragOver(false);
            addFiles(event.dataTransfer.files);
          }}
        >
          <header className={s.bar}>
            <DialogPrimitive.Close asChild>
              <button type="button" disabled={busy} className={s.back}>
                <span className={s.backIc}>
                  <ArrowLeft aria-hidden="true" size={18} />
                </span>
                <ClientAvatar name={clientName} seed={clientSlug} size={22} />
                <span className={`${s.backName} a-trunc`}>{clientName}</span>
              </button>
            </DialogPrimitive.Close>
            <DialogPrimitive.Title className="sr-only">{tr("Importar planejamento com IA", "Import a plan with AI")}</DialogPrimitive.Title>
            <Stepper current={step} labels={[tr("Enviar", "Upload"), tr("Conferir", "Check"), tr("Pronto", "Done")]} />
            <DialogPrimitive.Close asChild>
              <button type="button" disabled={busy} className={s.close} aria-label={phase === "done" ? tr("Fechar", "Close") : tr("Fechar e continuar depois", "Close and continue later")}>
                <X size={18} />
              </button>
            </DialogPrimitive.Close>
          </header>

          <div ref={scrollRef} className={s.scroll}>
            {phase === "loading" && (
              <div className={s.center}>
                <Loader2 className="h-6 w-6 animate-spin text-[var(--muted-ink)]" />
              </div>
            )}

            {phase === "upload" && (
              <div className={s.col}>
                <span className={s.spark}>
                  <Sparkles size={22} aria-hidden="true" />
                </span>
                <h1 className={s.hxl}>{tr("Envie o planejamento", "Upload the plan")}</h1>

                {!configured && (
                  <div role="alert" className="a-banner warn items-center">
                    <TriangleAlert size={16} className="shrink-0" aria-hidden="true" />
                    <span>{tr("A importação com IA ainda não está configurada neste ambiente.", "Import with AI is not configured in this environment yet.")}</span>
                  </div>
                )}

                {docs.length > 0 && <ul className={s.files}>{docs.map(fileRow)}</ul>}

                <button type="button" onClick={() => docInputRef.current?.click()} className={`${s.dz} ${docs.length ? "" : s.big}`} data-over={dragOver}>
                  <span aria-hidden="true" className={s.dzIc}>
                    {docs.length ? <FilePlus2 size={18} /> : <FileUp size={22} />}
                  </span>
                  <span className="a-grow">
                    <span className={`${s.dzT} block`}>
                      {docs.length ? tr("Adicionar outro documento", "Add another document") : tr("Solte o planejamento aqui ou clique para escolher", "Drop the plan here or click to choose")}
                    </span>
                    <span className={`${s.dzS} block`}>{tr("PDF, DOCX, XLSX, CSV ou TXT · até 4 MB no total", "PDF, DOCX, XLSX, CSV or TXT · up to 4 MB in total")}</span>
                  </span>
                </button>
                <input
                  ref={docInputRef}
                  type="file"
                  multiple
                  accept={ACCEPT}
                  className="hidden"
                  onChange={(event) => {
                    if (event.target.files) addFiles(event.target.files);
                    event.target.value = "";
                  }}
                />

                {mediaFiles.length > 0 && <ul className={s.files}>{mediaFiles.map(fileRow)}</ul>}

                <button type="button" onClick={() => mediaInputRef.current?.click()} className={s.dz}>
                  <span aria-hidden="true" className={s.dzIc}>
                    <Images size={18} />
                  </span>
                  <span className="a-grow">
                    <span className={`${s.dzT} block`}>{mediaFiles.length ? tr("Adicionar mais artes", "Add more creatives") : tr("Já tem as artes? Solte aqui", "Already have the creatives? Drop them here")}</span>
                    <span className={`${s.dzS} block`}>{tr("Opcional", "Optional")}</span>
                  </span>
                </button>
                <input
                  ref={mediaInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/quicktime"
                  className="hidden"
                  onChange={(event) => {
                    if (event.target.files) addFiles(event.target.files);
                    event.target.value = "";
                  }}
                />

                {(filesProblem || error) && <p role="alert" className={s.alert}>{filesProblem ?? error}</p>}

                <Button
                  type="button"
                  variant="aiSolid"
                  size="xl"
                  onClick={startImport}
                  disabled={busy || !configured || quotaReached || files.length === 0 || Boolean(filesProblem)}
                  className="mt-2.5 w-full"
                >
                  {busy ? (
                    <>
                      <Loader2 className="animate-spin" /> {progress ?? tr("Enviando...", "Uploading...")}
                    </>
                  ) : (
                    <>
                      <Sparkles /> {tr("Montar calendário", "Build calendar")}
                    </>
                  )}
                </Button>

                {quota && quota.limit !== null && (
                  <p className={s.quota} data-full={quotaReached}>
                    {!quotaReached && (
                      <span className="a-meter w-24" aria-hidden="true">
                        <i style={{ width: `${Math.min(100, Math.round((quota.used / Math.max(quota.limit, 1)) * 100))}%` }} />
                      </span>
                    )}
                    {quotaReached
                      ? tr(`As ${quota.limit} importações deste mês já foram usadas.`, `All ${quota.limit} imports for this month have been used.`)
                      : tr(`${quota.used} de ${quota.limit} importações deste mês`, `${quota.used} of ${quota.limit} imports this month`)}
                  </p>
                )}
              </div>
            )}

            {phase === "processing" && job && (
              <>
                <ImportProgress posts={job.progress} fileNames={[...job.files, ...job.media].map((file) => file.name)} />
                {error && <p role="alert" className={`${s.alert} px-6 pb-8 text-center`}>{error}</p>}
              </>
            )}

            {phase === "failed" && (
              <div className={s.fin}>
                <span className={s.failIc}>
                  <TriangleAlert size={24} aria-hidden="true" />
                </span>
                <h1 className={s.hxl}>{tr("Não foi possível montar o calendário", "Could not build the calendar")}</h1>
                {error && <p role="alert" className={s.finText}>{error}</p>}
                <Button
                  type="button"
                  size="lg"
                  onClick={() => {
                    setError(null);
                    setJob(null);
                    setPhase("upload");
                  }}
                >
                  {tr("Tentar de novo", "Try again")}
                </Button>
              </div>
            )}

            {phase === "review" && job?.proposal && (
              <ImportReview job={job} drafts={drafts} onChange={setDrafts} timeZone={timeZone} onTimeZone={setTimeZone} />
            )}

            {phase === "done" && done && (
              <div className={s.fin}>
                {doneMonth && (
                  <div className={`${s.card} ${s.finCal}`} aria-hidden="true">
                    <span className={s.bigstamp}>
                      <Check size={18} strokeWidth={3} />
                      {tr("Criadas", "Created")}
                    </span>
                    <div className={s.finHead}>
                      <ClientAvatar name={clientName} seed={clientSlug} size={22} />
                      <b className="a-trunc">{monthLabel(doneMonth, locale, true)}</b>
                    </div>
                    <div className={s.mc}>
                      {weekdayInitials(locale).map((day, index) => (
                        <span key={`${day}-${index}`} className={s.mcH}>{day.charAt(0)}</span>
                      ))}
                      {monthCells(doneMonth).map((day, index) => {
                        if (!day) return <span key={`blank-${index}`} />;
                        const count = done.dates.filter((date) => date === dayKey(doneMonth, day)).length;
                        return (
                          <span key={day} className={s.mcD} data-has={count > 0}>
                            {day}
                            {count > 0 && (
                              <span>
                                {Array.from({ length: Math.min(count, 3) }, (_, dot) => (
                                  <i key={dot} />
                                ))}
                              </span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
                <h1 className={s.hxl}>
                  {done.created === 1 ? tr("1 publicação no calendário", "1 post on the calendar") : tr(`${done.created} publicações no calendário`, `${done.created} posts on the calendar`)}
                </h1>
                {doneMonths.length > 1 && (
                  <p className={s.finText}>
                    {doneParts.slice(0, -1).join(", ")} {tr("e", "and")} {doneParts.at(-1)}.
                  </p>
                )}
                <Button type="button" size="xl" className="mt-2" onClick={() => finish(done)}>
                  {tr("Abrir o calendário", "Open the calendar")}
                  <ArrowRight />
                </Button>
              </div>
            )}
          </div>

          {phase === "review" && job?.proposal && (
            <footer className={s.foot}>
              <Button type="button" variant="ghost" onClick={discard} disabled={busy}>
                {tr("Descartar", "Discard")}
              </Button>
              {error ? (
                <p role="alert" className={s.footMsg} data-kind="error">{error}</p>
              ) : commitBlocker ? (
                <p aria-live="polite" className={s.footMsg} data-kind="warn">{commitBlocker}</p>
              ) : (
                <span className={s.footSpacer} />
              )}
              <Button type="button" variant="aiSolid" size="lg" onClick={commit} disabled={busy || Boolean(commitBlocker)}>
                {busy ? (
                  <>
                    <Loader2 className="animate-spin" /> {tr("Criando...", "Creating...")}
                  </>
                ) : (
                  <>
                    <Sparkles />
                    {selected.length === 1 ? tr("Criar 1 publicação", "Create 1 post") : tr(`Criar ${selected.length} publicações`, `Create ${selected.length} posts`)}
                  </>
                )}
              </Button>
            </footer>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
