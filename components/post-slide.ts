/**
 * Tipos da publicação como a API de calendário devolve, e os nomes das peças.
 * As telas ficam em components/workspace (agência) e components/review (cliente).
 */
import type { AppLocale } from "@/lib/locale";

export type PostStatus = "pending" | "approved" | "adjustments";

export const ATTACHMENT_TYPES: Record<string, string> = {
  post_feed: "Post Feed",
  post_stories: "Stories",
  post_linkedin: "LinkedIn",
  reels_cover: "Reels Cover",
  carousel: "Carrossel",
  other: "Outro",
};

const ATTACHMENT_TYPES_EN: Record<string, string> = {
  post_feed: "Feed Post",
  post_stories: "Stories",
  post_linkedin: "LinkedIn",
  reels_cover: "Reels Cover",
  carousel: "Carousel",
  other: "Other",
};

export function getAttachmentTypeLabels(locale: AppLocale): Record<string, string> {
  return locale === "pt-BR" ? ATTACHMENT_TYPES : ATTACHMENT_TYPES_EN;
}

export function getAttachmentTypeLabel(type: string, locale: AppLocale): string {
  return getAttachmentTypeLabels(locale)[type] ?? type;
}

export interface AnnotationPin {
  id: string;
  xPercent: number;
  yPercent: number;
  text: string;
  author: "agency" | "client";
  authorName?: string | null;
  resolved: boolean;
  createdAt: string;
  attachmentSlideId?: string | null;
}

export interface AttachmentSlide {
  id: string;
  order: number;
  url: string;
  mediaType?: string;
  label?: string | null;
  pins?: AnnotationPin[];
}

export interface AttachmentVersion {
  id: string;
  url: string;
  version: number;
  createdAt: string;
  slides?: AttachmentSlide[];
  pins: AnnotationPin[];
}

export interface PostAttachment {
  id: string;
  type: string;
  label: string | null;
  order: number;
  versions: AttachmentVersion[];
}

export interface Comment {
  id: string;
  author: "agency" | "client";
  authorName?: string | null;
  text: string;
  createdAt: string;
}

export interface Post {
  id: string;
  scheduledAt: string;
  channel: string;
  title?: string;
  copyText: string;
  status: PostStatus;
  comments: Comment[];
  attachments: PostAttachment[];
  productionStage?: string;
  assigneeId?: string | null;
  handoffNote?: string | null;
  assignee?: { id: string; name: string | null; email: string } | null;
  assignedAt?: string | null;
  assignedBy?: { id: string; name: string | null; email: string } | null;
  activity?: Array<{
    id: string;
    type: string;
    actorType: string;
    actorNameSnapshot: string;
    createdAt: string;
    invalidationReason?: string | null;
    creatives?: Array<{ versionNumber: number | null }>;
  }>;
  legacyApproval?: boolean;
}
