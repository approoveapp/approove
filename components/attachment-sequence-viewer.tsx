"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, Square } from "lucide-react";
import { SlideMediaPreview, SlideMediaThumb } from "./slide-media-preview";
import { useTr } from "@/components/v2/use-tr";
import { AttachmentSlideGrid } from "./attachment-slide-grid";
import { getAttachmentAspectRatio } from "./post-material-form";
import type { AttachmentVersion } from "@/lib/types";
import { resolveVersionSlides, type AttachmentVersionRecord } from "@/lib/attachment-slides";
import { cn } from "@/lib/utils";
import s from "@/components/workspace/workspace.module.css";

export type SequenceViewMode = "grid" | "single";

export function ViewModeToggle({
  value,
  onChange,
}: {
  value: SequenceViewMode;
  onChange: (mode: SequenceViewMode) => void;
}) {
  const { tr } = useTr();
  const options: { mode: SequenceViewMode; label: string; Icon: typeof LayoutGrid }[] = [
    { mode: "grid", label: tr("Grade", "Grid"), Icon: LayoutGrid },
    { mode: "single", label: tr("Uma a uma", "One by one"), Icon: Square },
  ];

  return (
    <div role="group" aria-label={tr("Modo de visualização", "View mode")} className={cn("a-seg", s.seg)} data-section="view-mode-toggle">
      {options.map(({ mode, label, Icon }) => (
        <button key={mode} type="button" aria-pressed={value === mode} onClick={() => onChange(mode)} data-view={mode}>
          <Icon size={14} />
          {label}
        </button>
      ))}
    </div>
  );
}

interface AttachmentSequenceViewerProps {
  attachmentType: string;
  version: AttachmentVersionRecord;
  viewMode: SequenceViewMode;
  onViewModeChange: (mode: SequenceViewMode) => void;
  slideIndex: number;
  onSlideIndexChange: (index: number) => void;
  /** Habilita adicionar, reordenar e remover slides na grade. */
  onVersionUpdated?: (version: AttachmentVersion) => void;
  canAnnotate?: boolean;
  author?: "agency" | "client";
  onPinCreate?: (
    versionId: string,
    xPercent: number,
    yPercent: number,
    text: string,
    author: "agency" | "client",
    slideId?: string | null
  ) => void;
  onPinResolve?: (pinId: string, resolved: boolean) => void;
  onPinDelete?: (pinId: string) => void;
  annotateSignal?: number;
  defaultAnnotate?: boolean;
}

/** As peças de uma versão: em grade ou uma a uma, com a tira de miniaturas. */
export function AttachmentSequenceViewer({
  attachmentType,
  version,
  viewMode,
  onViewModeChange,
  slideIndex,
  onSlideIndexChange,
  onVersionUpdated,
  canAnnotate = false,
  author = "agency",
  onPinCreate,
  onPinResolve,
  onPinDelete,
  annotateSignal,
  defaultAnnotate,
}: AttachmentSequenceViewerProps) {
  const { tr } = useTr();
  const slides = resolveVersionSlides(version);
  const safeIndex = Math.min(slideIndex, Math.max(slides.length - 1, 0));
  const currentSlide = slides[safeIndex];
  const touchStart = useRef<number | null>(null);

  if (viewMode === "grid") {
    return (
      <AttachmentSlideGrid
        versionId={version.id}
        attachmentType={attachmentType}
        slides={slides}
        aspectRatio={getAttachmentAspectRatio(attachmentType)}
        onVersionUpdated={onVersionUpdated}
        onOpenSlide={(index) => {
          onSlideIndexChange(index);
          onViewModeChange("single");
        }}
      />
    );
  }

  if (!currentSlide) return null;
  const many = slides.length > 1;
  const go = (by: number) => onSlideIndexChange(Math.min(Math.max(safeIndex + by, 0), slides.length - 1));

  return (
    <>
      <div className={cn(s.solo, !many && s.soloNoFilm)} data-section="solo">
        {many && (
          <button
            type="button"
            className={cn("a-icon-btn bordered round", s.soloNav)}
            onClick={() => go(-1)}
            disabled={safeIndex === 0}
            aria-label={tr("Slide anterior", "Previous slide")}
            data-action="slide-prev"
          >
            <ChevronLeft size={18} />
          </button>
        )}
        <div
          className={s.soloFrame}
          onTouchStart={(event) => {
            touchStart.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            if (touchStart.current == null || !many) return;
            const delta = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current;
            touchStart.current = null;
            if (Math.abs(delta) > 56) go(delta < 0 ? 1 : -1);
          }}
        >
          <div className="relative h-full w-full">
            <SlideMediaPreview
              key={currentSlide.id ?? `legacy-${currentSlide.order}`}
              url={currentSlide.url}
              mediaType={currentSlide.mediaType}
              pins={currentSlide.pins}
              canAnnotate={canAnnotate && currentSlide.mediaType !== "video"}
              author={author}
              onPinCreate={
                onPinCreate
                  ? (x, y, text, pinAuthor) => onPinCreate(version.id, x, y, text, pinAuthor, currentSlide.id)
                  : undefined
              }
              onPinResolve={onPinResolve}
              onPinDelete={onPinDelete}
              annotateSignal={annotateSignal}
              defaultAnnotate={defaultAnnotate}
            />
          </div>
        </div>
        {many && (
          <button
            type="button"
            className={cn("a-icon-btn bordered round", s.soloNav)}
            onClick={() => go(1)}
            disabled={safeIndex === slides.length - 1}
            aria-label={tr("Próximo slide", "Next slide")}
            data-action="slide-next"
          >
            <ChevronRight size={18} />
          </button>
        )}
      </div>

      {many && (
        <div className={s.film} data-section="film">
          {slides.map((slide, index) => (
            <button
              key={slide.id ?? `legacy-${slide.order}`}
              type="button"
              className={cn(s.filmItem, index === safeIndex && s.on)}
              onClick={() => onSlideIndexChange(index)}
              aria-label={tr(`Slide ${index + 1}`, `Slide ${index + 1}`)}
              aria-current={index === safeIndex}
            >
              <SlideMediaThumb url={slide.url} mediaType={slide.mediaType} />
              {slide.pins.some((pin) => !pin.resolved) && <i className={s.filmDot} />}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
