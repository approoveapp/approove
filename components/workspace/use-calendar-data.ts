"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTr } from "@/components/v2/use-tr";
import type { AnnotationPin, AttachmentVersion, Post, PostAttachment, PostStatus } from "@/components/post-slide";

export interface TeamMember {
  user: { id: string; name: string | null; email: string; image?: string | null };
  role?: string;
}

export interface SlideDraft {
  url: string;
  mediaType: "image" | "video";
}

export interface CalendarPermissions {
  canComment: boolean;
  canPin: boolean;
  canApprove: boolean;
}

export interface CalendarData {
  loading: boolean;
  error: string | null;
  errorCode: string | null;
  posts: Post[];
  isAdmin: boolean;
  /** Owner/admin da agência: pode decidir pelo cliente e ver o link dele. */
  canManage: boolean;
  clientName: string;
  agencyName: string;
  reviewerName: string | null;
  permissions: CalendarPermissions;
  teamMembers: TeamMember[];
  /** Quantas publicações cada pessoa tem em mãos (só para a agência). */
  teamLoad: Record<string, number>;
  shareToken: string | null;
  refresh: () => Promise<void>;
  setStatus: (postId: string, status: PostStatus) => Promise<boolean>;
  addComment: (postId: string, text: string) => Promise<boolean>;
  createPost: (input: {
    scheduledAt: string;
    channel: string;
    title: string;
    copyText: string;
    assigneeId: string | null;
  }) => Promise<Post>;
  updatePost: (postId: string, data: Partial<Pick<Post, "scheduledAt" | "channel" | "title" | "copyText" | "productionStage">>) => Promise<boolean>;
  deletePost: (postId: string) => Promise<boolean>;
  handoff: (postId: string, input: { productionStage: string; assigneeId: string | null; handoffNote?: string }) => Promise<void>;
  addAttachment: (postId: string, input: { type: string; label: string | null; url: string; slides?: SlideDraft[] }) => Promise<PostAttachment | null>;
  addVersion: (attachmentId: string, url: string, slides?: SlideDraft[]) => Promise<boolean>;
  replaceVersion: (attachmentId: string, version: AttachmentVersion) => void;
  createPin: (
    versionId: string,
    xPercent: number,
    yPercent: number,
    text: string,
    author: "agency" | "client",
    slideId?: string | null
  ) => Promise<void>;
  resolvePin: (pinId: string, resolved: boolean) => Promise<void>;
  deletePin: (pinId: string) => Promise<void>;
}

const byDate = (a: Post, b: Post) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();

function mapVersions(posts: Post[], map: (version: AttachmentVersion) => AttachmentVersion): Post[] {
  return posts.map((post) => ({
    ...post,
    attachments: (post.attachments || []).map((attachment) => ({
      ...attachment,
      versions: attachment.versions.map(map),
    })),
  }));
}

/**
 * Publicações de um calendário e tudo o que se faz com elas: a mesma fonte
 * serve à área de trabalho da agência e à revisão do cliente (link com `?t=`).
 */
export function useCalendarData(clientSlug: string, versionId: string, token: string | null): CalendarData {
  const { tr } = useTr();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [canManage, setCanManage] = useState(false);
  const [clientName, setClientName] = useState("");
  const [agencyName, setAgencyName] = useState("");
  const [reviewerName, setReviewerName] = useState<string | null>(null);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<CalendarPermissions>({ canComment: true, canPin: true, canApprove: true });
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [teamLoad, setTeamLoad] = useState<Record<string, number>>({});
  const teamLoaded = useRef(false);

  const fail = useCallback((message: string) => {
    window.alert(message);
  }, []);

  const loadTeam = useCallback(async () => {
    try {
      const response = await fetch("/api/team");
      if (!response.ok) return;
      const data = await response.json();
      setTeamMembers(data.members ?? []);
      const load: Record<string, number> = {};
      for (const [userId, entry] of Object.entries((data.load ?? {}) as Record<string, { production?: number; adjust?: number }>)) {
        load[userId] = (entry.production ?? 0) + (entry.adjust ?? 0);
      }
      setTeamLoad(load);
    } catch {
      // a lista do time só serve para passar adiante
    }
  }, []);

  const refresh = useCallback(async () => {
    const url = `/api/calendar/${clientSlug}/${versionId}/posts${token ? `?t=${encodeURIComponent(token)}` : ""}`;
    const response = await fetch(url);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const failure = new Error(data.error || tr("Não foi possível abrir este calendário.", "Could not open this calendar.")) as Error & { code?: string };
      failure.code = data.code;
      throw failure;
    }

    setIsAdmin(Boolean(data.isAdmin));
    setCanManage(Boolean(data.canManage));
    setShareToken(typeof data.shareToken === "string" ? data.shareToken : null);
    setReviewerName(data.access?.reviewer?.name ?? null);
    if (data.access?.permissions) setPermissions(data.access.permissions);
    setClientName(
      data.client?.name ||
        clientSlug
          .split("-")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" ")
    );
    setAgencyName(data.organization?.name ?? "");
    setPosts(((data.posts ?? []) as Post[]).slice().sort(byDate));

    if (data.isAdmin && !teamLoaded.current) {
      teamLoaded.current = true;
      void loadTeam();
    }
  }, [clientSlug, versionId, token, tr, loadTeam]);

  useEffect(() => {
    let cancelled = false;
    refresh()
      .catch((failure: Error & { code?: string }) => {
        if (cancelled) return;
        setError(failure.message);
        setErrorCode(failure.code ?? null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const setStatus = useCallback(
    async (postId: string, status: PostStatus) => {
      try {
        const response = await fetch(`/api/posts/${postId}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status, token }),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(typeof data.error === "string" ? data.error : tr("Não foi possível atualizar.", "Could not update."));
        }
        setPosts((prev) => prev.map((post) => (post.id === postId ? { ...post, status } : post)));
        await refresh().catch(() => {});
        return true;
      } catch (failure) {
        fail(failure instanceof Error ? failure.message : tr("Não foi possível atualizar.", "Could not update."));
        return false;
      }
    },
    [token, tr, refresh, fail]
  );

  const addComment = useCallback(
    async (postId: string, text: string) => {
      try {
        const response = await fetch(`/api/posts/${postId}/comments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, token }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(typeof data.error === "string" ? data.error : tr("Não foi possível comentar.", "Could not comment."));
        }
        setPosts((prev) =>
          prev.map((post) => (post.id === postId ? { ...post, comments: [...post.comments, data.comment] } : post))
        );
        return true;
      } catch (failure) {
        fail(failure instanceof Error ? failure.message : tr("Não foi possível comentar.", "Could not comment."));
        return false;
      }
    },
    [token, tr, fail]
  );

  const createPost = useCallback<CalendarData["createPost"]>(
    async (input) => {
      const response = await fetch(`/api/calendar/${clientSlug}/${versionId}/posts/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduledAt: input.scheduledAt,
          channel: input.channel,
          title: input.title,
          copyText: input.copyText,
          ...(input.assigneeId ? { assigneeId: input.assigneeId } : {}),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.post) {
        throw new Error(typeof data.error === "string" ? data.error : tr("Não foi possível criar a publicação.", "Could not create the post."));
      }
      const created: Post = { activity: [], ...data.post, comments: data.post.comments ?? [], attachments: data.post.attachments ?? [] };
      setPosts((prev) => [...prev, created].sort(byDate));
      return created;
    },
    [clientSlug, versionId, tr]
  );

  const updatePost = useCallback<CalendarData["updatePost"]>(
    async (postId, data) => {
      try {
        const response = await fetch(`/api/posts/${postId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(typeof body.error === "string" ? body.error : tr("Não foi possível salvar.", "Could not save."));
        }
        setPosts((prev) => prev.map((post) => (post.id === postId ? { ...post, ...body.post } : post)).sort(byDate));
        // Editar a legenda ou avançar a etapa mexe no histórico e na aprovação.
        await refresh().catch(() => {});
        return true;
      } catch (failure) {
        fail(failure instanceof Error ? failure.message : tr("Não foi possível salvar.", "Could not save."));
        return false;
      }
    },
    [tr, refresh, fail]
  );

  const deletePost = useCallback(
    async (postId: string) => {
      try {
        const response = await fetch(`/api/posts/${postId}`, { method: "DELETE" });
        if (!response.ok) throw new Error(tr("Não foi possível excluir.", "Could not delete."));
        setPosts((prev) => prev.filter((post) => post.id !== postId));
        return true;
      } catch (failure) {
        fail(failure instanceof Error ? failure.message : tr("Não foi possível excluir.", "Could not delete."));
        return false;
      }
    },
    [tr, fail]
  );

  const handoff = useCallback<CalendarData["handoff"]>(
    async (postId, input) => {
      const response = await fetch(`/api/posts/${postId}/handoff`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productionStage: input.productionStage,
          assigneeId: input.assigneeId || null,
          handoffNote: input.handoffNote?.trim() || undefined,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(typeof data.error === "string" ? data.error : tr("Não foi possível passar adiante.", "Could not hand off."));
      }
      await refresh().catch(() => {});
      void loadTeam();
    },
    [tr, refresh, loadTeam]
  );

  const addAttachment = useCallback<CalendarData["addAttachment"]>(
    async (postId, input) => {
      try {
        const response = await fetch(`/api/posts/${postId}/attachments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(typeof data.error === "string" ? data.error : tr("Não foi possível adicionar a arte.", "Could not add the creative."));
        }
        setPosts((prev) =>
          prev.map((post) =>
            post.id === postId ? { ...post, attachments: [...(post.attachments || []), data.attachment] } : post
          )
        );
        return data.attachment as PostAttachment;
      } catch (failure) {
        fail(failure instanceof Error ? failure.message : tr("Não foi possível adicionar a arte.", "Could not add the creative."));
        return null;
      }
    },
    [tr, fail]
  );

  const addVersion = useCallback<CalendarData["addVersion"]>(
    async (attachmentId, url, slides) => {
      try {
        const response = await fetch(`/api/attachments/${attachmentId}/versions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url, slides }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(typeof data.error === "string" ? data.error : tr("Não foi possível subir a versão.", "Could not upload the version."));
        }
        setPosts((prev) =>
          prev.map((post) => ({
            ...post,
            attachments: (post.attachments || []).map((attachment) =>
              attachment.id === attachmentId ? { ...attachment, versions: [...attachment.versions, data.version] } : attachment
            ),
          }))
        );
        // Uma versão nova pode invalidar a aprovação anterior.
        await refresh().catch(() => {});
        return true;
      } catch (failure) {
        fail(failure instanceof Error ? failure.message : tr("Não foi possível subir a versão.", "Could not upload the version."));
        return false;
      }
    },
    [tr, refresh, fail]
  );

  const replaceVersion = useCallback((attachmentId: string, version: AttachmentVersion) => {
    setPosts((prev) =>
      prev.map((post) => ({
        ...post,
        attachments: (post.attachments || []).map((attachment) =>
          attachment.id === attachmentId
            ? { ...attachment, versions: attachment.versions.map((item) => (item.id === version.id ? version : item)) }
            : attachment
        ),
      }))
    );
  }, []);

  const createPin = useCallback<CalendarData["createPin"]>(
    async (attachmentVersionId, xPercent, yPercent, text, author, slideId) => {
      try {
        const response = await fetch(`/api/attachment-versions/${attachmentVersionId}/pins`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ xPercent, yPercent, text, author, slideId, token }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (response.status === 404) {
            await refresh().catch(() => {});
            fail(tr("A publicação mudou. Recarregamos: marque de novo.", "The post changed. We reloaded it: mark it again."));
            return;
          }
          throw new Error(typeof data.error === "string" ? data.error : tr("Não foi possível marcar.", "Could not add the pin."));
        }
        const created: AnnotationPin = {
          id: data.pin.id,
          xPercent: data.pin.xPercent,
          yPercent: data.pin.yPercent,
          text: data.pin.text,
          author: data.pin.author,
          authorName: data.pin.authorName ?? null,
          resolved: Boolean(data.pin.resolved),
          createdAt: data.pin.createdAt,
          attachmentSlideId: data.pin.attachmentSlideId ?? null,
        };
        setPosts((prev) =>
          mapVersions(prev, (version) => {
            if (version.id !== attachmentVersionId) return version;
            if (slideId && version.slides?.length) {
              return {
                ...version,
                slides: version.slides.map((slide) =>
                  slide.id === slideId
                    ? { ...slide, pins: [...(slide.pins ?? []).filter((pin) => pin.id !== created.id), created] }
                    : slide
                ),
              };
            }
            return { ...version, pins: [...(version.pins ?? []).filter((pin) => pin.id !== created.id), created] };
          })
        );
      } catch (failure) {
        fail(failure instanceof Error ? failure.message : tr("Não foi possível marcar.", "Could not add the pin."));
      }
    },
    [token, tr, refresh, fail]
  );

  const patchPins = useCallback((map: (pins: AnnotationPin[]) => AnnotationPin[]) => {
    setPosts((prev) =>
      mapVersions(prev, (version) => ({
        ...version,
        pins: map(version.pins ?? []),
        slides: (version.slides ?? []).map((slide) => ({ ...slide, pins: map(slide.pins ?? []) })),
      }))
    );
  }, []);

  const resolvePin = useCallback(
    async (pinId: string, resolved: boolean) => {
      try {
        const response = await fetch(`/api/attachment-versions/any/pins`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ pinId, resolved, token }),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(typeof data.error === "string" ? data.error : tr("Não foi possível atualizar o pin.", "Could not update the pin."));
        }
        patchPins((pins) => pins.map((pin) => (pin.id === pinId ? { ...pin, resolved } : pin)));
      } catch (failure) {
        fail(failure instanceof Error ? failure.message : tr("Não foi possível atualizar o pin.", "Could not update the pin."));
      }
    },
    [token, tr, patchPins, fail]
  );

  const deletePin = useCallback(
    async (pinId: string) => {
      try {
        const response = await fetch(`/api/attachment-versions/any/pins`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ pinId, token }),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(typeof data.error === "string" ? data.error : tr("Não foi possível excluir o pin.", "Could not delete the pin."));
        }
        patchPins((pins) => pins.filter((pin) => pin.id !== pinId));
      } catch (failure) {
        fail(failure instanceof Error ? failure.message : tr("Não foi possível excluir o pin.", "Could not delete the pin."));
      }
    },
    [token, tr, patchPins, fail]
  );

  return useMemo(
    () => ({
      loading,
      error,
      errorCode,
      posts,
      isAdmin,
      canManage,
      clientName,
      agencyName,
      reviewerName,
      permissions,
      teamMembers,
      teamLoad,
      shareToken,
      refresh,
      setStatus,
      addComment,
      createPost,
      updatePost,
      deletePost,
      handoff,
      addAttachment,
      addVersion,
      replaceVersion,
      createPin,
      resolvePin,
      deletePin,
    }),
    [
      loading, error, errorCode, posts, isAdmin, canManage, clientName, agencyName, reviewerName, permissions,
      teamMembers, teamLoad, shareToken, refresh, setStatus, addComment, createPost, updatePost, deletePost,
      handoff, addAttachment, addVersion, replaceVersion, createPin, resolvePin, deletePin,
    ]
  );
}
