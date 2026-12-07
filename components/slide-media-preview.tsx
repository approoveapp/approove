"use client";

import { Film, ImageIcon } from "lucide-react";
import { AnnotationLayer } from "./annotation-layer";
import type { AnnotationPin } from "@/lib/types";
import { isVideoUrl, type MediaType } from "@/lib/media-utils";
import s from "@/components/workspace/workspace.module.css";

interface SlideMediaPreviewProps {
  url: string;
  mediaType?: MediaType;
  pins: AnnotationPin[];
  canAnnotate?: boolean;
  author?: "agency" | "client";
  onPinCreate?: (
    xPercent: number,
    yPercent: number,
    text: string,
    author: "agency" | "client"
  ) => void;
  onPinResolve?: (pinId: string, resolved: boolean) => void;
  onPinDelete?: (pinId: string) => void;
  annotateSignal?: number;
  defaultAnnotate?: boolean;
}

/** Uma peça em tamanho grande: imagem com pins ou vídeo com controles. */
export function SlideMediaPreview({
  url,
  mediaType,
  pins,
  canAnnotate = false,
  author = "agency",
  onPinCreate,
  onPinResolve,
  onPinDelete,
  annotateSignal,
  defaultAnnotate,
}: SlideMediaPreviewProps) {
  const isVideo = mediaType === "video" || isVideoUrl(url);

  if (isVideo) {
    return (
      <div className={s.videoBox} data-section="video">
        <video src={url} controls playsInline />
      </div>
    );
  }

  return (
    <AnnotationLayer
      imageUrl={url}
      pins={pins}
      onPinCreate={onPinCreate}
      onPinResolve={onPinResolve}
      onPinDelete={onPinDelete}
      canAnnotate={canAnnotate}
      author={author}
      annotateSignal={annotateSignal}
      defaultAnnotate={defaultAnnotate}
    />
  );
}

/** Miniatura que preenche o quadro: vídeo mostra o primeiro quadro. */
export function SlideMediaThumb({ url, mediaType }: { url: string; mediaType?: MediaType }) {
  const isVideo = mediaType === "video" || isVideoUrl(url);

  if (isVideo && url) {
    return <video src={url} muted playsInline preload="metadata" className="h-full w-full object-cover" />;
  }

  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="h-full w-full object-cover" />;
  }

  return (
    <span className="flex h-full w-full items-center justify-center bg-[var(--sand)] text-[var(--faint)]">
      {isVideo ? <Film className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />}
    </span>
  );
}
