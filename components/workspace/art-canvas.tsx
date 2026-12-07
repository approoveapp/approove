"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import {
  Clapperboard, Film, FolderOpen, GalleryHorizontal, Image as ImageIcon, Link2, Loader2, Plus, Smartphone, Square, Upload, type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AttachmentSequenceViewer, ViewModeToggle, type SequenceViewMode } from "@/components/attachment-sequence-viewer";
import { CarouselSlidesInput } from "@/components/carousel-slides-input";
import { MediaSourceInput } from "@/components/media-source-input";
import {
  PostMaterialForm, buildAttachmentRequestBody, createEmptyMaterialDraft, getAttachmentAspectRatio, isMaterialDraftValid,
} from "@/components/post-material-form";
import { getAttachmentTypeLabel, type Post, type PostAttachment } from "@/components/post-slide";
import { SlideMediaThumb } from "@/components/slide-media-preview";
import { VersionSelector } from "@/components/version-selector";
import { useTr } from "@/components/v2/use-tr";
import { resolveVersionSlides } from "@/lib/attachment-slides";
import { MEDIA_UPLOAD_ACCEPT } from "@/lib/media-utils";
import { getAttachmentVersionNumbers, isViewingHistoricalAttachment, isViewingLatestApprovalPackage } from "@/lib/viewed-approval-package";
import { cn } from "@/lib/utils";
import type { CalendarData, SlideDraft } from "./use-calendar-data";
import { uploadAll } from "./upload";
import s from "./workspace.module.css";

export interface ArtCanvasHandle {
  /** Volta todas as peças para a versão vigente. */
  showCurrent: () => void;
  /** Abre a peça e o slide de um pin, uma a uma. */
  openSlide: (attachmentIndex: number, slideIndex: number) => void;
  /** Abre o seletor de arquivos para subir uma versão da peça atual (ou a primeira arte). */
  pickNewVersion: () => void;
  /** Mostra uma a uma, pronto para marcar. */
  showSingle: () => void;
  hasImage: () => boolean;
}

interface ArtCanvasProps {
  post: Post;
  /** A agência edita (peças, versões, slides); o cliente só olha e marca. */
  editable: boolean;
  canAnnotate: boolean;
  author: "agency" | "client";
  data: Pick<CalendarData, "createPin" | "resolvePin" | "deletePin" | "replaceVersion" | "addAttachment" | "addVersion">;
  onViewedPackageChange?: (isLatest: boolean) => void;
  annotateSignal?: number;
  defaultAnnotate?: boolean;
}

const PIECE_TYPES: Array<{ type: string; Icon: LucideIcon; pt: string; en: string; multiple: boolean }> = [
  { type: "post_feed", Icon: Square, pt: "1 imagem ou vídeo", en: "1 image or video", multiple: false },
  { type: "carousel", Icon: GalleryHorizontal, pt: "várias imagens", en: "several images", multiple: true },
  { type: "reels_cover", Icon: Clapperboard, pt: "vídeo vertical ou capa", en: "vertical video or cover", multiple: false },
  { type: "post_stories", Icon: Smartphone, pt: "telas 9:16", en: "9:16 screens", multiple: true },
];

const emptySlides = (): SlideDraft[] => [
  { url: "", mediaType: "image" },
  { url: "", mediaType: "image" },
];

/** Tela pontilhada com as peças da publicação: abas, grade ou uma a uma, versões e pins. */
export const ArtCanvas = forwardRef<ArtCanvasHandle, ArtCanvasProps>(function ArtCanvas(
  { post, editable, canAnnotate, author, data, onViewedPackageChange, annotateSignal, defaultAnnotate },
  ref
) {
  const { tr, locale } = useTr();
  const attachments = post.attachments ?? [];
  const [activeAttachmentIndex, setActiveAttachmentIndex] = useState(0);
  const [activeVersionIndex, setActiveVersionIndex] = useState<Record<string, number>>({});
  const [viewModes, setViewModes] = useState<Record<string, SequenceViewMode>>({});
  const [slideIndex, setSlideIndex] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [materialOpen, setMaterialOpen] = useState(false);
  const [materialDraft, setMaterialDraft] = useState(createEmptyMaterialDraft);
  const [versionOpen, setVersionOpen] = useState(false);
  const [versionUrl, setVersionUrl] = useState("");
  const [versionSlides, setVersionSlides] = useState<SlideDraft[]>(emptySlides);

  const fileInput = useRef<HTMLInputElement>(null);
  /** O que fazer com os arquivos escolhidos: uma peça nova (de um tipo) ou uma versão. */
  const pending = useRef<{ kind: "piece"; type: string | null } | { kind: "version"; attachmentId: string }>({ kind: "piece", type: null });

  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const safeAttachmentIndex = attachments.length ? Math.min(activeAttachmentIndex, attachments.length - 1) : 0;
  const currentAttachment: PostAttachment | undefined = attachments[safeAttachmentIndex];
  const rawVersionIndex = currentAttachment
    ? (activeVersionIndex[currentAttachment.id] ?? currentAttachment.versions.length - 1)
    : 0;
  const currentVersionIndex = currentAttachment
    ? Math.min(Math.max(rawVersionIndex, 0), currentAttachment.versions.length - 1)
    : 0;
  const currentVersion = currentAttachment?.versions[currentVersionIndex];
  const currentSlides = currentVersion ? resolveVersionSlides(currentVersion) : [];
  const hasArt = Boolean(currentAttachment && currentVersion && currentSlides[0]?.url);
  const many = currentSlides.length > 1;
  const viewMode: SequenceViewMode = currentAttachment
    ? (viewModes[currentAttachment.id] ?? (many && !narrow ? "grid" : "single"))
    : "single";
  const setViewMode = (mode: SequenceViewMode) => {
    if (currentAttachment) setViewModes((prev) => ({ ...prev, [currentAttachment.id]: mode }));
  };

  const versionNumbers = getAttachmentVersionNumbers(currentAttachment, activeVersionIndex);
  const viewingHistorical = isViewingHistoricalAttachment(currentAttachment, activeVersionIndex);
  const viewingLatestPackage = isViewingLatestApprovalPackage(attachments, activeVersionIndex);

  useEffect(() => {
    onViewedPackageChange?.(viewingLatestPackage);
  }, [viewingLatestPackage, onViewedPackageChange]);

  const labelOf = (attachment: PostAttachment) => attachment.label || getAttachmentTypeLabel(attachment.type, locale);

  const openPicker = useCallback((next: typeof pending.current, multiple: boolean) => {
    pending.current = next;
    const input = fileInput.current;
    if (!input) return;
    input.multiple = multiple;
    input.value = "";
    input.click();
  }, []);

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((file) => file.size > 0);
    if (files.length === 0) return;
    const target = pending.current;
    setBusy(files.length > 1 ? tr(`Enviando ${files.length} arquivos…`, `Uploading ${files.length} files…`) : tr("Enviando…", "Uploading…"));
    try {
      const uploaded = await uploadAll(files, locale);
      if (target.kind === "version") {
        const ok = await data.addVersion(target.attachmentId, uploaded[0].url, uploaded.length > 1 ? uploaded : undefined);
        if (ok) setActiveVersionIndex({});
      } else {
        const type = target.type ?? (uploaded.length > 1 ? "carousel" : "post_feed");
        if (type === "carousel" && uploaded.length < 2) {
          window.alert(tr("Um carrossel precisa de pelo menos 2 imagens.", "A carousel needs at least 2 images."));
          return;
        }
        const created = await data.addAttachment(post.id, {
          type,
          label: null,
          url: uploaded[0].url,
          slides: uploaded.length > 1 ? uploaded : undefined,
        });
        if (created) {
          setActiveAttachmentIndex(attachments.length);
          setSlideIndex(0);
        }
      }
    } catch (failure) {
      window.alert(failure instanceof Error ? failure.message : tr("Não foi possível enviar.", "Could not upload."));
    } finally {
      setBusy(null);
    }
  };

  const pickNewVersion = useCallback(() => {
    if (!currentAttachment) {
      openPicker({ kind: "piece", type: null }, true);
      return;
    }
    const slides = resolveVersionSlides(currentAttachment.versions[currentAttachment.versions.length - 1]);
    openPicker({ kind: "version", attachmentId: currentAttachment.id }, currentAttachment.type === "carousel" || slides.length > 1);
  }, [currentAttachment, openPicker]);

  useImperativeHandle(
    ref,
    () => ({
      showCurrent: () => setActiveVersionIndex({}),
      openSlide: (attachmentIndex, index) => {
        const attachment = attachments[attachmentIndex];
        if (!attachment) return;
        setActiveAttachmentIndex(attachmentIndex);
        setActiveVersionIndex((prev) => {
          const next = { ...prev };
          delete next[attachment.id];
          return next;
        });
        setSlideIndex(index);
        setViewModes((prev) => ({ ...prev, [attachment.id]: "single" }));
      },
      pickNewVersion,
      showSingle: () => {
        if (currentAttachment) setViewModes((prev) => ({ ...prev, [currentAttachment.id]: "single" }));
      },
      hasImage: () => currentSlides.some((slide) => slide.mediaType !== "video"),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [attachments, currentAttachment, currentSlides.length, pickNewVersion]
  );

  const submitMaterial = async () => {
    if (!isMaterialDraftValid(materialDraft)) return;
    const payload = buildAttachmentRequestBody(materialDraft);
    setMaterialOpen(false);
    const created = await data.addAttachment(post.id, payload);
    if (created) {
      setActiveAttachmentIndex(attachments.length);
      setSlideIndex(0);
    }
    setMaterialDraft(createEmptyMaterialDraft());
  };

  const versionIsCarousel = currentAttachment?.type === "carousel";
  const versionValid = versionIsCarousel
    ? versionSlides.filter((item) => item.url.trim()).length >= 2
    : Boolean(versionUrl.trim());
  const submitVersion = async () => {
    if (!currentAttachment || !versionValid) return;
    setVersionOpen(false);
    const slides = versionSlides.filter((item) => item.url.trim());
    const ok = versionIsCarousel
      ? await data.addVersion(currentAttachment.id, slides[0].url, slides)
      : await data.addVersion(currentAttachment.id, versionUrl.trim());
    if (ok) setActiveVersionIndex({});
    setVersionUrl("");
    setVersionSlides(emptySlides());
  };

  const dropHandlers =
    editable && !hasArt
      ? {
          onDragOver: (event: React.DragEvent) => {
            event.preventDefault();
            setDragOver(true);
          },
          onDragLeave: () => setDragOver(false),
          onDrop: (event: React.DragEvent) => {
            event.preventDefault();
            setDragOver(false);
            pending.current = { kind: "piece", type: null };
            void handleFiles(event.dataTransfer.files);
          },
        }
      : {};

  const addPieceMenu = editable ? (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={s.pieceAdd} data-action="add-piece">
          <Plus size={15} />
          {tr("Peça", "Piece")}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[268px]">
        <DropdownMenuLabel>{tr("Nova peça desta publicação", "New piece for this post")}</DropdownMenuLabel>
        {PIECE_TYPES.map((item) => (
          <DropdownMenuItem
            key={item.type}
            className="h-[46px] cursor-pointer"
            onSelect={() => openPicker({ kind: "piece", type: item.type }, item.multiple)}
            data-piece-type={item.type}
          >
            <span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-[9px] bg-[var(--cream)]">
              <item.Icon size={15} />
            </span>
            <span className="min-w-0">
              <span className="block whitespace-nowrap font-semibold leading-tight">{getAttachmentTypeLabel(item.type, locale)}</span>
              <span className="block whitespace-nowrap text-[12px] leading-tight text-[var(--muted-ink)]">{tr(item.pt, item.en)}</span>
            </span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="cursor-pointer" onSelect={() => setMaterialOpen(true)} data-piece-type="other">
          <Link2 size={15} />
          {tr("Outro tipo ou link…", "Another type or a link…")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ) : null;

  return (
    <div className={cn("a-dotgrid", s.canvas, dragOver && hasArt && s.dragging)} data-section="canvas" {...dropHandlers}>
      <input
        ref={fileInput}
        type="file"
        accept={MEDIA_UPLOAD_ACCEPT}
        className="hidden"
        onChange={(event) => {
          if (event.target.files) void handleFiles(event.target.files);
        }}
        data-input="art-files"
      />

      {(attachments.length > 0 || editable) && hasArt && (
        <div className={s.ctools} data-section="canvas-tools">
          <div className={s.pieces}>
            {attachments.map((attachment, index) => {
              const last = attachment.versions[attachment.versions.length - 1];
              const slides = last ? resolveVersionSlides(last) : [];
              return (
                <button
                  key={attachment.id}
                  type="button"
                  className={cn(s.piece, index === safeAttachmentIndex && s.on)}
                  onClick={() => {
                    setActiveAttachmentIndex(index);
                    setSlideIndex(0);
                  }}
                  aria-pressed={index === safeAttachmentIndex}
                  data-piece={attachment.id}
                >
                  <span className={s.pt}>{slides[0] && <SlideMediaThumb url={slides[0].url} mediaType={slides[0].mediaType} />}</span>
                  {labelOf(attachment)}
                  {slides.length > 1 && <span className={s.n}>{slides.length}</span>}
                </button>
              );
            })}
            {addPieceMenu}
          </div>
          <span className="a-grow" />
          {viewingHistorical && versionNumbers ? (
            <span className={s.versionNote}>
              {tr(`A atual é a versão ${versionNumbers.current}`, `Version ${versionNumbers.current} is current`)}
            </span>
          ) : !viewingLatestPackage ? (
            <span className={s.versionNote}>{tr("Outra peça está numa versão anterior", "Another piece is on an older version")}</span>
          ) : null}
          {many && <ViewModeToggle value={viewMode} onChange={setViewMode} />}
          {currentAttachment && (
            <VersionSelector
              versions={currentAttachment.versions}
              currentIndex={currentVersionIndex}
              onSelect={(index) => setActiveVersionIndex((prev) => ({ ...prev, [currentAttachment.id]: index }))}
              onAddVersion={editable ? () => setVersionOpen(true) : undefined}
            />
          )}
        </div>
      )}

      <div className={cn(s.cstage, !hasArt && s.auto)}>
        {hasArt && currentAttachment && currentVersion ? (
          <AttachmentSequenceViewer
            key={currentVersion.id}
            attachmentType={currentAttachment.type}
            version={currentVersion}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            slideIndex={slideIndex}
            onSlideIndexChange={setSlideIndex}
            onVersionUpdated={
              editable && currentVersionIndex === currentAttachment.versions.length - 1
                ? (version) => data.replaceVersion(currentAttachment.id, version)
                : undefined
            }
            canAnnotate={canAnnotate && currentVersionIndex === currentAttachment.versions.length - 1}
            author={author}
            onPinCreate={canAnnotate ? data.createPin : undefined}
            onPinResolve={canAnnotate ? data.resolvePin : undefined}
            onPinDelete={canAnnotate ? data.deletePin : undefined}
            annotateSignal={annotateSignal}
            defaultAnnotate={defaultAnnotate}
          />
        ) : editable ? (
          <div className={cn(s.drop, dragOver && s.over)} data-section="drop-zone">
            <div className={s.fan} aria-hidden="true">
              <span className={s.fanA}><ImageIcon size={22} strokeWidth={1.6} /></span>
              <span className={s.fanB}><Upload size={22} /></span>
              <span className={s.fanC}><Film size={22} strokeWidth={1.6} /></span>
            </div>
            <h3>{tr("Solte a arte aqui", "Drop the art here")}</h3>
            <p>{tr("Uma imagem, várias para um carrossel, ou um vídeo.", "One image, several for a carousel, or a video.")}</p>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
              <Button variant="outline" onClick={() => openPicker({ kind: "piece", type: null }, true)} data-action="choose-files">
                <FolderOpen />
                {tr("Escolher arquivos", "Choose files")}
              </Button>
              <Button variant="ghost" onClick={() => setMaterialOpen(true)} data-action="use-link">
                <Link2 />
                {tr("Usar um link", "Use a link")}
              </Button>
            </div>
          </div>
        ) : (
          <div className={s.drop} data-section="no-art">
            <span className="a-empty-ic flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--cream)] text-[var(--ink-2)]">
              <ImageIcon size={22} />
            </span>
            <h3>{tr("Ainda sem arte", "No art yet")}</h3>
          </div>
        )}

        {busy && (
          <div className={s.busy} role="status">
            <span className={s.busyPill}>
              <Loader2 size={16} className="a-spin" />
              {busy}
            </span>
          </div>
        )}
      </div>

      <Dialog open={materialOpen} onOpenChange={setMaterialOpen}>
        <DialogContent className="sm:max-w-md" data-component="material-dialog">
          <DialogTitle>{tr("Nova peça", "New piece")}</DialogTitle>
          <div className="max-h-[60vh] overflow-y-auto">
            <PostMaterialForm draft={materialDraft} onChange={setMaterialDraft} dense />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setMaterialOpen(false)}>{tr("Cancelar", "Cancel")}</Button>
            <Button onClick={submitMaterial} disabled={!isMaterialDraftValid(materialDraft)} data-action="confirm-material">
              {tr("Adicionar", "Add")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {currentAttachment && (
        <Dialog open={versionOpen} onOpenChange={setVersionOpen}>
          <DialogContent className="sm:max-w-md" data-component="version-dialog">
            <DialogTitle>
              {tr(`Versão ${currentAttachment.versions.length + 1}`, `Version ${currentAttachment.versions.length + 1}`)}
              <span className="ml-2 text-[13px] font-medium text-[var(--muted-ink)]">{labelOf(currentAttachment)}</span>
            </DialogTitle>
            <div className="max-h-[60vh] overflow-y-auto">
              {versionIsCarousel ? (
                <CarouselSlidesInput
                  slides={versionSlides}
                  onChange={setVersionSlides}
                  aspectRatio={getAttachmentAspectRatio(currentAttachment.type)}
                  dense
                />
              ) : (
                <MediaSourceInput
                  value={versionUrl}
                  onChange={setVersionUrl}
                  aspectRatio={getAttachmentAspectRatio(currentAttachment.type)}
                  compact
                  allowVideo
                />
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setVersionOpen(false)}>{tr("Cancelar", "Cancel")}</Button>
              <Button onClick={submitVersion} disabled={!versionValid} data-action="confirm-version">
                <Upload />
                {tr("Subir versão", "Upload version")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
});
