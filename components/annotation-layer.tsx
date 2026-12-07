"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import { MapPin, Check, X, Maximize2, Eye, EyeOff, Trash2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AnnotationPin } from "./post-slide";
import { useLocale } from "@/components/locale-provider";
import { localizedText } from "@/lib/locale";
import { timeAgo } from "@/lib/format-dates";
import { cn } from "@/lib/utils";

interface AnnotationLayerProps {
  imageUrl: string;
  pins: AnnotationPin[];
  onPinCreate?: (
    xPercent: number,
    yPercent: number,
    text: string,
    author: "agency" | "client"
  ) => void | Promise<void>;
  onPinResolve?: (pinId: string, resolved: boolean) => void;
  onPinDelete?: (pinId: string) => void | Promise<void>;
  canAnnotate: boolean;
  author: "agency" | "client";
  /** Cada novo valor liga o modo de marcar (o botão "Pedir ajustes" do cliente usa isto). */
  annotateSignal?: number;
  /** Já abre marcando: no celular do cliente, tocar na arte marca um ajuste. */
  defaultAnnotate?: boolean;
}

interface DisplaySize {
  width: number;
  height: number;
}

function computeContainedSize(
  containerWidth: number,
  containerHeight: number,
  naturalWidth: number,
  naturalHeight: number
): DisplaySize | null {
  if (containerWidth < 1 || containerHeight < 1 || naturalWidth < 1 || naturalHeight < 1) {
    return null;
  }

  const scale = Math.min(
    containerWidth / naturalWidth,
    containerHeight / naturalHeight
  );

  return {
    width: Math.round(naturalWidth * scale),
    height: Math.round(naturalHeight * scale),
  };
}

interface NewPinState {
  x: number;
  y: number;
  isFullscreen: boolean;
}

interface ScreenPoint {
  left: number;
  top: number;
}

function getPinScreenPoint(
  img: HTMLImageElement | null,
  xPercent: number,
  yPercent: number
): ScreenPoint | null {
  if (!img) return null;
  const rect = img.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return null;
  return {
    left: rect.left + (xPercent / 100) * rect.width,
    top: rect.top + (yPercent / 100) * rect.height,
  };
}

function computePopupPosition(anchor: ScreenPoint): { left: number; top: number } {
  const popupWidth = 288;
  const popupHeight = 210;
  const margin = 12;
  const markerOffset = 36;

  let left = anchor.left - popupWidth / 2;
  let top = anchor.top - popupHeight - markerOffset;

  left = Math.max(margin, Math.min(left, window.innerWidth - popupWidth - margin));

  if (top < margin) {
    top = anchor.top + markerOffset;
  }

  top = Math.max(margin, Math.min(top, window.innerHeight - popupHeight - margin));

  return { left, top };
}

function NewPinForm({
  anchor,
  newPinText,
  onChangeText,
  onCreate,
  onCancel,
  inputRef,
  isSubmitting,
}: {
  anchor: ScreenPoint;
  newPinText: string;
  onChangeText: (value: string) => void;
  onCreate: () => void;
  onCancel: () => void;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  isSubmitting: boolean;
}) {
  const locale = useLocale();
  const tr = (pt: string, en: string) => localizedText(locale, pt, en);
  const { left, top } = computePopupPosition(anchor);

  return (
    <div
      className="fixed z-[10001] w-72 animate-in fade-in zoom-in-95 duration-150"
      style={{ left, top }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      data-pin-form
    >
      <div className="rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-3 shadow-[var(--sh-pop)]">
        <div className="mb-2 flex items-center gap-2">
          <span className="a-pin sm"><MapPin size={11} strokeWidth={2.4} /></span>
          <b className="text-[13px] font-bold text-[var(--ink)]">{tr("Novo ajuste", "New change")}</b>
          <span className="a-grow" />
          <button type="button" className="a-icon-btn sm" onClick={onCancel} aria-label={tr("Cancelar", "Cancel")}>
            <X size={14} />
          </button>
        </div>
        <textarea
          ref={inputRef}
          value={newPinText}
          onChange={(e) => onChangeText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onCreate(); }
            if (e.key === "Escape") { e.stopPropagation(); onCancel(); }
          }}
          placeholder={tr("O que precisa mudar aqui?", "What needs to change here?")}
          className="a-input area min-h-[62px] resize-none text-[13.5px]"
          rows={2}
          autoFocus
          data-input="pin-text"
        />
        <div className="mt-2 flex justify-end">
          <Button size="sm" onClick={onCreate} disabled={!newPinText.trim() || isSubmitting} data-action="create-pin">
            {isSubmitting ? tr("Marcando…", "Adding…") : tr("Marcar", "Add pin")}
          </Button>
        </div>
      </div>
    </div>
  );
}

function computePinDetailPosition(anchor: ScreenPoint): { left: number; top: number } {
  const popupWidth = 288;
  const popupHeight = 200;
  const margin = 12;
  const sideOffset = 36;

  let left = anchor.left + sideOffset;
  let top = anchor.top - popupHeight / 2;

  if (left + popupWidth > window.innerWidth - margin) {
    left = anchor.left - sideOffset - popupWidth;
  }

  left = Math.max(margin, Math.min(left, window.innerWidth - popupWidth - margin));
  top = Math.max(margin, Math.min(top, window.innerHeight - popupHeight - margin));

  return { left, top };
}

function ActivePinDetail({
  pin,
  anchor,
  onResolve,
  onDelete,
}: {
  pin: AnnotationPin;
  anchor: ScreenPoint;
  onResolve?: (pinId: string, resolved: boolean) => void;
  onDelete?: (pinId: string) => void;
}) {
  const locale = useLocale();
  const tr = (pt: string, en: string) => localizedText(locale, pt, en);
  const isResolved = pin.resolved;
  const { left, top } = computePinDetailPosition(anchor);
  const hasActions = onResolve || onDelete;

  const handleDelete = () => {
    if (!onDelete) return;
    if (!window.confirm(tr("Excluir esta anotação?", "Delete this annotation?"))) return;
    onDelete(pin.id);
  };

  const who =
    pin.authorName?.trim() || (pin.author === "client" ? tr("Cliente", "Client") : tr("Agência", "Agency"));

  return (
    <div
      data-pin-popup
      className="fixed z-[10001] w-72 animate-in fade-in zoom-in-95 duration-150"
      style={{ left, top }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-3 shadow-[var(--sh-pop)]">
        <div className="flex items-center gap-1.5 whitespace-nowrap text-[12.5px]">
          <b className="a-trunc font-semibold text-[var(--ink)]">{who}</b>
          <span className="text-[var(--muted-ink)]">{timeAgo(pin.createdAt, locale)}</span>
          {isResolved && (
            <span className="a-chip sm a-c-green ml-auto">
              <Check size={11} strokeWidth={2.6} />
              {tr("Resolvido", "Resolved")}
            </span>
          )}
        </div>
        <p className={cn("mt-1 whitespace-pre-wrap text-[13.5px] leading-[1.45] text-[var(--ink)]", isResolved && "text-[var(--muted-ink)] line-through")}>
          {pin.text}
        </p>

        {hasActions && (
          <div className="mt-2.5 flex items-center gap-1.5">
            {onResolve &&
              (isResolved ? (
                <Button size="sm" variant="outline" onClick={() => onResolve(pin.id, false)} data-action="reopen-pin">
                  <RotateCcw /> {tr("Reabrir", "Reopen")}
                </Button>
              ) : (
                <Button size="sm" variant="green" onClick={() => onResolve(pin.id, true)} data-action="resolve-pin">
                  <Check strokeWidth={2.6} /> {tr("Resolver", "Resolve")}
                </Button>
              ))}
            <span className="a-grow" />
            {onDelete && (
              <button type="button" className="a-icon-btn" onClick={handleDelete} aria-label={tr("Excluir", "Delete")} title={tr("Excluir", "Delete")} data-action="delete-pin">
                <Trash2 size={15} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function dedupePins(pins: AnnotationPin[]): AnnotationPin[] {
  const byId = new Map<string, AnnotationPin>();
  for (const pin of pins) {
    const existing = byId.get(pin.id);
    if (!existing || (pin.resolved && !existing.resolved)) {
      byId.set(pin.id, pin);
    }
  }
  return Array.from(byId.values());
}

function PinCountBadge({
  total,
  pending,
  className,
}: {
  total: number;
  pending: number;
  className: string;
}) {
  const locale = useLocale();
  const tr = (pt: string, en: string) => localizedText(locale, pt, en);
  if (total === 0) return null;

  return (
    <div className={className}>
      <MapPin className="h-3.5 w-3.5" />
      <span>
        {total} {total === 1 ? "pin" : "pins"}
        {pending > 0 && pending < total && (
          <span className="font-normal opacity-90">
            {" "}· {pending} {pending === 1 ? tr("aberto", "open") : tr("abertos", "open")}
          </span>
        )}
      </span>
    </div>
  );
}

function PinMarker({
  pin,
  index,
  isActive,
  onToggle,
}: {
  pin: AnnotationPin;
  index?: number;
  isActive: boolean;
  onToggle: () => void;
}) {
  const isResolved = Boolean(pin.resolved);

  return (
    <button
      type="button"
      data-pin-marker
      data-pin-id={pin.id}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={cn("a-pin transition-transform hover:scale-110", isResolved && "done", isActive && "scale-110")}
      aria-label={pin.text}
    >
      {isResolved ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <span>{index != null ? index + 1 : "?"}</span>}
    </button>
  );
}

export function AnnotationLayer({
  imageUrl,
  pins,
  onPinCreate,
  onPinResolve,
  onPinDelete,
  canAnnotate,
  author,
  annotateSignal,
  defaultAnnotate = false,
}: AnnotationLayerProps) {
  const locale = useLocale();
  const tr = (pt: string, en: string) => localizedText(locale, pt, en);
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [activePinAnchor, setActivePinAnchor] = useState<ScreenPoint | null>(null);
  const [newPin, setNewPin] = useState<NewPinState | null>(null);
  const [newPinAnchor, setNewPinAnchor] = useState<ScreenPoint | null>(null);
  const [newPinText, setNewPinText] = useState("");
  const [isCreatingPin, setIsCreatingPin] = useState(false);
  const [annotateMode, setAnnotateMode] = useState(defaultAnnotate && canAnnotate);
  const [showPins, setShowPins] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [displaySize, setDisplaySize] = useState<DisplaySize | null>(null);
  const [fullscreenSize, setFullscreenSize] = useState<DisplaySize | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const normalImgRef = useRef<HTMLImageElement>(null);
  const fullscreenImgRef = useRef<HTMLImageElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const closeActivePin = useCallback(() => {
    setActivePinId(null);
    setActivePinAnchor(null);
  }, []);

  const pinsKey = pins.map((p) => p.id).join(",");

  const recalcNormalSize = useCallback(() => {
    const container = containerRef.current;
    const img = normalImgRef.current;
    if (!container || !img?.naturalWidth) return;

    const { width, height } = container.getBoundingClientRect();
    const size = computeContainedSize(width, height, img.naturalWidth, img.naturalHeight);
    if (size) setDisplaySize(size);
  }, []);

  const recalcFullscreenSize = useCallback(() => {
    const img = fullscreenImgRef.current;
    if (!img?.naturalWidth) return;

    const maxWidth = window.innerWidth * 0.9;
    const maxHeight = window.innerHeight * 0.9;
    const size = computeContainedSize(maxWidth, maxHeight, img.naturalWidth, img.naturalHeight);
    if (size) setFullscreenSize(size);
  }, []);

  useEffect(() => {
    setImageLoaded(false);
    setDisplaySize(null);
    setFullscreenSize(null);
    setAnnotateMode(defaultAnnotate && canAnnotate);
    setShowPins(true);
    setFullscreen(false);
    closeActivePin();
    setNewPin(null);
    setNewPinAnchor(null);
    setNewPinText("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageUrl, closeActivePin]);

  useEffect(() => {
    if (!annotateSignal || !canAnnotate) return;
    setAnnotateMode(true);
    setShowPins(true);
  }, [annotateSignal, canAnnotate]);

  // No toque, a arte já nasce pronta para marcar; o valor chega depois da montagem.
  useEffect(() => {
    if (defaultAnnotate && canAnnotate) setAnnotateMode(true);
  }, [defaultAnnotate, canAnnotate]);

  // Esc sai do modo de marcar (depois de fechar o formulário, se houver um aberto).
  useEffect(() => {
    if (!annotateMode || defaultAnnotate) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !newPin && !fullscreen) setAnnotateMode(false);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [annotateMode, defaultAnnotate, newPin, fullscreen]);

  useEffect(() => {
    if (isCreatingPin) return;
    closeActivePin();
    setNewPin(null);
    setNewPinAnchor(null);
    setNewPinText("");
  }, [pinsKey, closeActivePin, isCreatingPin]);

  useEffect(() => {
    if (!activePinId) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Element;
      if (target.closest("[data-pin-popup]") || target.closest("[data-pin-marker]")) {
        return;
      }
      closeActivePin();
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [activePinId, closeActivePin]);

  useEffect(() => {
    if (!activePinId || fullscreen) return;

    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) {
          closeActivePin();
        }
      },
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [activePinId, fullscreen, closeActivePin]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver(() => {
      recalcNormalSize();
    });
    observer.observe(el);

    const intersection = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          recalcNormalSize();
        }
      },
      { threshold: 0.1 }
    );
    intersection.observe(el);

    return () => {
      observer.disconnect();
      intersection.disconnect();
    };
  }, [recalcNormalSize, imageUrl, imageLoaded]);

  useEffect(() => {
    if (fullscreen) {
      recalcFullscreenSize();
      window.addEventListener("resize", recalcFullscreenSize);
      return () => window.removeEventListener("resize", recalcFullscreenSize);
    }
  }, [fullscreen, recalcFullscreenSize, imageLoaded]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!fullscreen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [fullscreen]);

  const updateNewPinAnchor = useCallback(() => {
    if (!newPin) {
      setNewPinAnchor(null);
      return;
    }
    const img = newPin.isFullscreen ? fullscreenImgRef.current : normalImgRef.current;
    const point = getPinScreenPoint(img, newPin.x, newPin.y);
    setNewPinAnchor(point);
  }, [newPin]);

  useEffect(() => {
    updateNewPinAnchor();
    if (!newPin) return;

    window.addEventListener("resize", updateNewPinAnchor);
    window.addEventListener("scroll", updateNewPinAnchor, true);
    return () => {
      window.removeEventListener("resize", updateNewPinAnchor);
      window.removeEventListener("scroll", updateNewPinAnchor, true);
    };
  }, [newPin, updateNewPinAnchor, displaySize, fullscreenSize, fullscreen]);

  const updateActivePinAnchor = useCallback(() => {
    if (!activePinId) {
      setActivePinAnchor(null);
      return;
    }
    const pin = pins.find((p) => p.id === activePinId);
    if (!pin) {
      setActivePinAnchor(null);
      return;
    }
    const img = fullscreen ? fullscreenImgRef.current : normalImgRef.current;
    const point = getPinScreenPoint(img, pin.xPercent, pin.yPercent);
    setActivePinAnchor(point);
  }, [activePinId, pins, fullscreen]);

  useEffect(() => {
    updateActivePinAnchor();
    if (!activePinId) return;

    window.addEventListener("resize", updateActivePinAnchor);
    window.addEventListener("scroll", updateActivePinAnchor, true);
    return () => {
      window.removeEventListener("resize", updateActivePinAnchor);
      window.removeEventListener("scroll", updateActivePinAnchor, true);
    };
  }, [activePinId, updateActivePinAnchor, displaySize, fullscreenSize, fullscreen]);

  useEffect(() => {
    if (!activePinId) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeActivePin();
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [activePinId, closeActivePin]);

  useEffect(() => {
    if (!newPin) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNewPin(null);
        setNewPinText("");
        setNewPinAnchor(null);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [newPin]);

  const closeFullscreen = useCallback(() => {
    setFullscreen(false);
    setAnnotateMode(defaultAnnotate && canAnnotate);
    setNewPin(null);
    setNewPinAnchor(null);
    closeActivePin();
  }, [closeActivePin, defaultAnnotate, canAnnotate]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && fullscreen) {
        closeFullscreen();
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [fullscreen, closeFullscreen]);

  const getRelativeCoords = useCallback((e: React.MouseEvent, isFullscreenView: boolean) => {
    const img = isFullscreenView ? fullscreenImgRef.current : normalImgRef.current;
    if (!img) return null;

    const rect = img.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return null;

    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    if (x < 0 || x > 100 || y < 0 || y > 100) return null;
    return { x, y };
  }, []);

  const handleImageClick = useCallback((e: React.MouseEvent, isFullscreenView: boolean) => {
    if (!annotateMode) return;
    e.stopPropagation();

    const coords = getRelativeCoords(e, isFullscreenView);
    if (!coords) return;

    const img = isFullscreenView ? fullscreenImgRef.current : normalImgRef.current;
    const anchor = getPinScreenPoint(img, coords.x, coords.y);

    setNewPin({ ...coords, isFullscreen: isFullscreenView });
    setNewPinAnchor(anchor ?? { left: e.clientX, top: e.clientY });
    setNewPinText("");
    closeActivePin();
    setTimeout(() => inputRef.current?.focus(), 50);
  }, [annotateMode, getRelativeCoords, closeActivePin]);

  const handleCreatePin = async () => {
    if (!newPin || !newPinText.trim() || !onPinCreate || isCreatingPin) return;

    const { x, y } = newPin;
    const text = newPinText.trim();

    setIsCreatingPin(true);
    try {
      await Promise.resolve(onPinCreate(x, y, text, author));
      setNewPin(null);
      setNewPinAnchor(null);
      setNewPinText("");
    } finally {
      setIsCreatingPin(false);
    }
  };

  const handleCancelPin = () => {
    setNewPin(null);
    setNewPinAnchor(null);
    setNewPinText("");
  };

  const toggleAnnotateMode = (e: React.MouseEvent) => {
    e.stopPropagation();
    setAnnotateMode((prev) => {
      if (prev) setNewPin(null);
      return !prev;
    });
  };

  const toggleShowPins = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowPins((prev) => {
      if (prev) {
        closeActivePin();
        setNewPin(null);
        setNewPinAnchor(null);
      }
      return !prev;
    });
  };

  const handlePinToggle = useCallback((pin: AnnotationPin) => {
    if (activePinId === pin.id) {
      closeActivePin();
      return;
    }

    const img = fullscreen ? fullscreenImgRef.current : normalImgRef.current;
    const anchor = getPinScreenPoint(img, pin.xPercent, pin.yPercent);
    setActivePinId(pin.id);
    setActivePinAnchor(anchor);
    setNewPin(null);
    setNewPinAnchor(null);
    setNewPinText("");
  }, [activePinId, fullscreen, closeActivePin]);

  const hasPins = pins.length > 0;

  const openFullscreen = (e: React.MouseEvent) => {
    e.stopPropagation();
    closeActivePin();
    setNewPin(null);
    setFullscreen(true);
  };

  const handleNormalImageLoad = () => {
    setImageLoaded(true);
    recalcNormalSize();
  };

  const handleFullscreenImageLoad = () => {
    recalcFullscreenSize();
  };

  const handlePinResolve = useCallback((pinId: string, resolved: boolean) => {
    onPinResolve?.(pinId, resolved);
    closeActivePin();
  }, [onPinResolve, closeActivePin]);

  const handlePinDelete = useCallback((pinId: string) => {
    onPinDelete?.(pinId);
    closeActivePin();
  }, [onPinDelete, closeActivePin]);

  const uniquePins = dedupePins(pins);
  const unresolvedPins = uniquePins.filter((p) => !p.resolved);
  const resolvedPins = uniquePins.filter((p) => p.resolved);
  const allPins = [...unresolvedPins, ...resolvedPins];
  const totalPinCount = uniquePins.length;
  const pendingPinCount = unresolvedPins.length;

  const renderPinCountBadge = (className: string) => (
    showPins ? (
      <PinCountBadge
        total={totalPinCount}
        pending={pendingPinCount}
        className={className}
      />
    ) : null
  );

  const renderPins = () => (
    <>
      {showPins && allPins.map((pin) => {
        const unresolvedIndex = unresolvedPins.findIndex((p) => p.id === pin.id);
        return (
          <div
            key={pin.id}
            className={`absolute ${pin.resolved ? "z-[12]" : "z-10"}`}
            style={{
              left: `${pin.xPercent}%`,
              top: `${pin.yPercent}%`,
              transform: "translate(-50%, -50%)",
            }}
          >
            <PinMarker
              pin={pin}
              index={unresolvedIndex >= 0 ? unresolvedIndex : undefined}
              isActive={activePinId === pin.id}
              onToggle={() => handlePinToggle(pin)}
            />
          </div>
        );
      })}

      {newPin && (showPins || annotateMode) && (
        <div
          className="absolute z-20 pointer-events-none"
          style={{ left: `${newPin.x}%`, top: `${newPin.y}%`, transform: "translate(-50%, -50%)" }}
        >
          <span className="a-pin animate-bounce">
            <MapPin className="h-3.5 w-3.5" strokeWidth={2.4} />
          </span>
        </div>
      )}
    </>
  );

  const renderActivePinPortal = () => {
    if (!mounted || !activePinId || !activePinAnchor) return null;
    const pin = pins.find((p) => p.id === activePinId);
    if (!pin) return null;

    return createPortal(
      <ActivePinDetail
        pin={pin}
        anchor={activePinAnchor}
        onResolve={onPinResolve ? handlePinResolve : undefined}
        onDelete={onPinDelete ? handlePinDelete : undefined}
      />,
      document.body
    );
  };

  const renderNewPinPortal = () => {
    if (!mounted || !newPin || !newPinAnchor || !(showPins || annotateMode)) return null;

    return createPortal(
      <NewPinForm
        anchor={newPinAnchor}
        newPinText={newPinText}
        onChangeText={setNewPinText}
        onCreate={handleCreatePin}
        onCancel={handleCancelPin}
        inputRef={inputRef}
        isSubmitting={isCreatingPin}
      />,
      document.body
    );
  };

  return (
    <>
      {renderActivePinPortal()}
      {renderNewPinPortal()}
      <div className="relative w-full h-full" data-component="annotation-layer">
        <div ref={containerRef} className="absolute inset-0 flex items-center justify-center">
          {displaySize ? (
            <div
              className={cn(
                "relative shrink-0 rounded-[10px] bg-[var(--surface)] shadow-[0_0_0_6px_var(--surface),var(--sh-2)]",
                annotateMode ? "cursor-crosshair" : "cursor-zoom-in"
              )}
              style={{ width: displaySize.width, height: displaySize.height }}
              onClick={(e) => {
                if (annotateMode) {
                  handleImageClick(e, false);
                } else {
                  openFullscreen(e);
                }
              }}
              data-section="art"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={normalImgRef}
                src={imageUrl}
                alt=""
                width={displaySize.width}
                height={displaySize.height}
                className="block w-full h-full object-contain rounded-[10px] select-none"
                draggable={false}
                onLoad={handleNormalImageLoad}
              />
              {!fullscreen && renderPins()}
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              ref={normalImgRef}
              src={imageUrl}
              alt=""
              className="sr-only"
              onLoad={handleNormalImageLoad}
            />
          )}
        </div>

        {annotateMode && !defaultAnnotate && !fullscreen && (
          <span className="pointer-events-none absolute left-1/2 top-1 z-20 inline-flex h-9 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-[#1b1917] pl-2.5 pr-3.5 text-[13px] font-medium text-[#f4e9e1] shadow-[var(--sh-2)]">
            <MapPin size={15} />
            {tr("Clique na arte onde quer o ajuste", "Click the art where you want the change")}
            <kbd className="rounded-md bg-white/15 px-1.5 py-0.5 text-[11px] font-semibold">Esc</kbd>
          </span>
        )}

        <div className="absolute bottom-0 right-0 z-20 flex items-center gap-1.5" data-section="art-controls">
          {hasPins && (
            <button
              type="button"
              onClick={toggleShowPins}
              className="a-icon-btn bordered"
              aria-pressed={!showPins}
              title={showPins ? tr("Ocultar pins", "Hide pins") : tr("Mostrar pins", "Show pins")}
              aria-label={showPins ? tr("Ocultar pins", "Hide pins") : tr("Mostrar pins", "Show pins")}
            >
              {showPins ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          )}

          {canAnnotate && !defaultAnnotate && (
            <Button
              type="button"
              size="sm"
              variant={annotateMode ? "default" : "outline"}
              onClick={toggleAnnotateMode}
              aria-pressed={annotateMode}
              data-action="toggle-annotate"
            >
              <MapPin />
              {annotateMode ? tr("Marcando", "Marking") : tr("Marcar na arte", "Mark on the art")}
            </Button>
          )}

          <button
            type="button"
            onClick={openFullscreen}
            className="a-icon-btn bordered"
            title={tr("Ampliar", "Enlarge")}
            aria-label={tr("Ampliar", "Enlarge")}
            data-action="fullscreen"
          >
            <Maximize2 size={15} />
          </button>
        </div>
      </div>

      {mounted && fullscreen && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/95 flex items-center justify-center"
          onClick={closeFullscreen}
          role="dialog"
          aria-modal="true"
          aria-label={tr("Visualização ampliada da arte", "Enlarged creative view")}
        >
          {/* Close button */}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); closeFullscreen(); }}
            className="absolute top-4 right-4 z-10 flex items-center justify-center w-11 h-11 rounded-full bg-white/15 text-white hover:bg-white/25 border border-white/20 transition-colors shadow-lg"
            aria-label={tr("Fechar visualização ampliada", "Close enlarged view")}
            title={tr("Fechar (Esc)", "Close (Esc)")}
          >
            <X className="h-6 w-6" />
          </button>

          {/* Toolbar */}
          <div
            className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            {hasPins && (
              <button
                type="button"
                onClick={toggleShowPins}
                className={`flex items-center gap-1.5 whitespace-nowrap px-3 py-2 rounded-full text-sm font-medium transition-colors ${
                  showPins
                    ? "bg-white/10 text-white hover:bg-white/20"
                    : "bg-white/20 text-white"
                }`}
                title={showPins ? tr("Ocultar marcações", "Hide markers") : tr("Mostrar marcações", "Show markers")}
              >
                {showPins ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                Pins
              </button>
            )}
            {canAnnotate && (
              <button
                type="button"
                onClick={toggleAnnotateMode}
                className={`flex items-center gap-1.5 whitespace-nowrap px-3 py-2 rounded-full text-sm font-medium transition-colors ${
                  annotateMode
                    ? "bg-white text-[#1b1917]"
                    : "bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                <MapPin className="h-4 w-4" />
                {annotateMode ? tr("Marcando", "Marking") : tr("Marcar na arte", "Mark on the art")}
              </button>
            )}
          </div>

          {renderPinCountBadge(
            "absolute top-4 left-4 z-10 flex items-center gap-1.5 whitespace-nowrap px-3 py-2 rounded-full bg-[var(--coral)] text-white text-sm font-semibold shadow-lg"
          )}

          <div
            className={`relative shrink-0 z-0 ${annotateMode ? "cursor-crosshair" : ""}`}
            style={
              fullscreenSize
                ? { width: fullscreenSize.width, height: fullscreenSize.height }
                : { maxWidth: "90vw", maxHeight: "90vh" }
            }
            onClick={(e) => {
              e.stopPropagation();
              if (annotateMode) handleImageClick(e, true);
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={fullscreenImgRef}
              src={imageUrl}
              alt=""
              width={fullscreenSize?.width}
              height={fullscreenSize?.height}
              className="block w-full h-full object-contain rounded-lg select-none"
              draggable={false}
              onLoad={handleFullscreenImageLoad}
            />
            {renderPins()}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
