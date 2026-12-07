"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Film, ImagePlus, Loader2, MapPin, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/locale-provider";
import { localizedText } from "@/lib/locale";
import { MediaSourceInput } from "./media-source-input";
import { SlideMediaThumb } from "./slide-media-preview";
import type { ResolvedSlide } from "@/lib/attachment-slides";
import type { AttachmentVersion } from "@/lib/types";
import { cn } from "@/lib/utils";
import s from "@/components/workspace/workspace.module.css";

const TILE_ASPECT: Record<"square" | "story" | "auto", string> = {
  square: s.ratioSquare,
  story: s.ratioStory,
  auto: s.ratioAuto,
};

interface AttachmentSlideGridProps {
  versionId: string;
  attachmentType: string;
  slides: ResolvedSlide[];
  aspectRatio: "square" | "story" | "auto";
  onOpenSlide: (index: number) => void;
  /** Quando presente, o grid permite adicionar, reordenar e remover slides. */
  onVersionUpdated?: (version: AttachmentVersion) => void;
}

export function AttachmentSlideGrid({
  versionId,
  attachmentType,
  slides,
  aspectRatio,
  onOpenSlide,
  onVersionUpdated,
}: AttachmentSlideGridProps) {
  const locale = useLocale();
  const tr = (pt: string, en: string) => localizedText(locale, pt, en);
  const [busy, setBusy] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newUrl, setNewUrl] = useState("");
  const [newMediaType, setNewMediaType] = useState<"image" | "video">("image");

  // Slides legados (sem id) não passam pela API de slides.
  const canManage = !!onVersionUpdated && slides.every((slide) => slide.id);
  const minSlides = attachmentType === "carousel" ? 2 : 1;
  const tileAspect = TILE_ASPECT[aspectRatio];

  const patchVersion = async (
    method: "PATCH" | "POST" | "DELETE",
    body?: Record<string, unknown>
  ) => {
    const response = await fetch(`/api/attachment-versions/${versionId}/slides`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(typeof data.error === "string" ? data.error : tr("Erro ao atualizar slides", "Could not update slides"));
    }
    onVersionUpdated?.(data.version);
  };

  const moveSlide = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= slides.length) return;
    const ids = slides.map((slide) => slide.id as string);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setBusy(ids[index]);
    try {
      await patchVersion("PATCH", { slideIds: ids });
    } catch (error) {
      alert(error instanceof Error ? error.message : tr("Erro ao reordenar", "Could not reorder"));
    } finally {
      setBusy(null);
    }
  };

  const deleteSlide = async (slideId: string) => {
    if (!confirm(tr("Remover este slide?", "Remove this slide?"))) return;
    setBusy(slideId);
    try {
      await patchVersion("DELETE", { slideId });
    } catch (error) {
      alert(error instanceof Error ? error.message : tr("Erro ao remover slide", "Could not remove slide"));
    } finally {
      setBusy(null);
    }
  };

  const addSlide = async () => {
    if (!newUrl.trim()) return;
    setBusy("add");
    try {
      await patchVersion("POST", { url: newUrl, mediaType: newMediaType });
      setNewUrl("");
      setShowAdd(false);
    } catch (error) {
      alert(error instanceof Error ? error.message : tr("Erro ao adicionar slide", "Could not add slide"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={s.gridScroll} data-section="slide-grid">
      <div className={s.slides}>
        {slides.map((slide, index) => {
          const openPins = slide.pins.filter((pin) => !pin.resolved).length;
          const isVideo = slide.mediaType === "video";

          return (
            <div key={slide.id ?? `legacy-${slide.order}`} className={s.slide} data-slide={index + 1}>
              <button
                type="button"
                onClick={() => onOpenSlide(index)}
                className={cn(s.slideOpen, tileAspect)}
                aria-label={tr(`Abrir slide ${index + 1}`, `Open slide ${index + 1}`)}
              >
                <SlideMediaThumb url={slide.url} mediaType={slide.mediaType} />
              </button>

              {slides.length > 1 && <span className={s.slideNo}>{index + 1}</span>}

              <div className={s.slideBadges}>
                {isVideo && (
                  <span className={s.vidBadge}>
                    <Film size={12} />
                  </span>
                )}
                {openPins > 0 && (
                  <span className={s.pinc}>
                    <MapPin size={11} strokeWidth={2.4} />
                    {openPins}
                  </span>
                )}
              </div>

              {canManage && slides.length > 1 && (
                <div className={s.slideTools}>
                  {busy === slide.id ? (
                    <Loader2 className="a-spin mx-auto my-1 h-3.5 w-3.5 text-[var(--muted-ink)]" />
                  ) : (
                    <>
                      <span className="flex items-center">
                        <button
                          type="button"
                          className="a-icon-btn sm"
                          disabled={index === 0 || busy !== null}
                          onClick={() => moveSlide(index, -1)}
                          aria-label={tr("Mover para a esquerda", "Move left")}
                        >
                          <ChevronLeft size={14} />
                        </button>
                        <button
                          type="button"
                          className="a-icon-btn sm"
                          disabled={index === slides.length - 1 || busy !== null}
                          onClick={() => moveSlide(index, 1)}
                          aria-label={tr("Mover para a direita", "Move right")}
                        >
                          <ChevronRight size={14} />
                        </button>
                      </span>
                      <button
                        type="button"
                        className="a-icon-btn sm"
                        style={{ color: "var(--coral-ink)" }}
                        disabled={slides.length <= minSlides || busy !== null}
                        onClick={() => deleteSlide(slide.id as string)}
                        aria-label={tr("Remover slide", "Remove slide")}
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {canManage && !showAdd && (
          <button type="button" onClick={() => setShowAdd(true)} className={cn(s.slideAdd, tileAspect)} data-action="add-slide">
            <ImagePlus size={22} />
            {tr("Adicionar", "Add")}
          </button>
        )}

        {canManage && showAdd && (
          <div className={s.addPanel}>
            <div className="flex items-center justify-between">
              <b className="text-[13px] font-bold">{tr("Novo slide", "New slide")}</b>
              <button
                type="button"
                className="a-icon-btn sm"
                onClick={() => {
                  setShowAdd(false);
                  setNewUrl("");
                }}
                aria-label={tr("Cancelar", "Cancel")}
              >
                <X size={14} />
              </button>
            </div>
            <MediaSourceInput
              value={newUrl}
              onChange={(url, mediaType) => {
                setNewUrl(url);
                if (mediaType) setNewMediaType(mediaType);
              }}
              compact
              allowVideo
            />
            <Button type="button" size="sm" disabled={!newUrl.trim() || busy === "add"} onClick={addSlide}>
              {busy === "add" ? <Loader2 className="a-spin" /> : <Plus />}
              {tr("Adicionar slide", "Add slide")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
