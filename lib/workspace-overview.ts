import "server-only";

import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { postState, type PostState } from "@/lib/post-state";

/** Publicação resumida para o menu, a página Hoje e o calendário geral. */
export interface OverviewPost {
  id: string;
  title: string;
  channel: string;
  scheduledAt: string;
  state: PostState;
  clientId: string;
  assigneeId: string | null;
  assignee: { id: string; name: string | null; email: string; image: string | null } | null;
  cover: string | null;
  /** Quando a publicação mudou de mãos pela última vez (ou foi editada). */
  movedAt: string;
}

export interface OverviewClient {
  id: string;
  slug: string;
  name: string;
  version: string;
  versionId: string | null;
  /** Link da agência; só chega para quem gerencia o workspace. */
  token: string | null;
  counts: Record<PostState, number>;
  total: number;
}

export interface ClientNote {
  postId: string;
  author: string;
  text: string;
  openPins: number;
  createdAt: string;
}

export interface WaitingClient {
  clientId: string;
  /** Publicações enviadas e ainda sem resposta. */
  waiting: number;
  /** Enviadas ao cliente, com ou sem resposta. */
  sent: number;
  reviewed: number;
  oldestSentAt: string | null;
  lastAccess: { name: string; at: string } | null;
}

export interface ActivityItem {
  id: string;
  type: string;
  actor: string;
  actorType: string;
  postId: string;
  postTitle: string;
  clientName: string;
  clientSlug: string;
  createdAt: string;
}

export interface WorkspaceOverview {
  clients: OverviewClient[];
  posts: OverviewPost[];
  /** Ids das publicações que esperam por quem está logado. */
  needsYou: string[];
}

const emptyCounts = (): Record<PostState, number> => ({ copy: 0, design: 0, review: 0, client: 0, adjust: 0, ok: 0 });

/** Janela do painel: do mês passado em diante. O histórico fica no calendário de cada cliente. */
export function overviewSince(now = new Date(), monthsBack = 1) {
  return new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
}

/**
 * Clientes e publicações recentes da organização, com o estado de cada uma.
 * `cache` evita repetir a consulta entre o layout e a página no mesmo request.
 */
export const loadWorkspaceOverview = cache(
  async (organizationId: string, userId: string, canManage: boolean, monthsBack = 1): Promise<WorkspaceOverview> => {
    const since = overviewSince(new Date(), monthsBack);
    const clients = await prisma.client.findMany({
      where: { organizationId },
      orderBy: { name: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        versions: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            version: true,
            tokens: canManage
              ? {
                  where: { kind: "agency", revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
                  orderBy: { createdAt: "desc" },
                  take: 1,
                  select: { token: true },
                }
              : false,
            posts: {
              where: { scheduledAt: { gte: since } },
              orderBy: { scheduledAt: "asc" },
              select: {
                id: true,
                title: true,
                channel: true,
                scheduledAt: true,
                status: true,
                productionStage: true,
                assigneeId: true,
                assignedAt: true,
                updatedAt: true,
                assignee: { select: { id: true, name: true, email: true, image: true } },
                attachments: {
                  orderBy: { order: "asc" },
                  take: 1,
                  select: { versions: { orderBy: { version: "desc" }, take: 1, select: { url: true } } },
                },
              },
            },
          },
        },
      },
    });

    const posts: OverviewPost[] = [];
    const overviewClients: OverviewClient[] = clients.map((client) => {
      const version = client.versions[0];
      const counts = emptyCounts();
      for (const post of version?.posts ?? []) {
        const state = postState(post);
        counts[state] += 1;
        posts.push({
          id: post.id,
          title: post.title.trim(),
          channel: post.channel,
          scheduledAt: post.scheduledAt.toISOString(),
          state,
          clientId: client.id,
          assigneeId: post.assigneeId,
          assignee: post.assignee,
          cover: post.attachments[0]?.versions[0]?.url ?? null,
          movedAt: (post.assignedAt ?? post.updatedAt).toISOString(),
        });
      }
      const tokens = version && "tokens" in version ? (version.tokens as Array<{ token: string }> | undefined) : undefined;
      return {
        id: client.id,
        slug: client.slug,
        name: client.name,
        version: version?.version ?? "v1",
        versionId: version?.id ?? null,
        token: tokens?.[0]?.token ?? null,
        counts,
        total: version?.posts.length ?? 0,
      };
    });

    const needsYou = posts
      .filter((post) => {
        if (post.state === "adjust") return canManage || post.assigneeId === userId || post.assigneeId === null;
        if (post.state === "review") return canManage || post.assigneeId === userId;
        if (post.state === "copy" || post.state === "design") return post.assigneeId === userId;
        return false;
      })
      .map((post) => post.id);

    return { clients: overviewClients, posts, needsYou };
  }
);

/** O que o cliente disse nas publicações com ajustes pedidos: último comentário e pins abertos. */
export async function loadClientNotes(postIds: string[]): Promise<Record<string, ClientNote>> {
  if (postIds.length === 0) return {};
  const [comments, pins] = await Promise.all([
    prisma.comment.findMany({
      where: { postItemId: { in: postIds }, author: "client" },
      orderBy: { createdAt: "desc" },
      select: { postItemId: true, authorName: true, text: true, createdAt: true },
    }),
    prisma.annotationPin.findMany({
      where: {
        resolved: false,
        author: "client",
        attachmentVersion: { postAttachment: { postItemId: { in: postIds } } },
      },
      orderBy: { createdAt: "desc" },
      select: {
        text: true,
        authorName: true,
        createdAt: true,
        attachmentVersion: { select: { postAttachment: { select: { postItemId: true } } } },
      },
    }),
  ]);

  const notes: Record<string, ClientNote> = {};
  for (const pin of pins) {
    const postId = pin.attachmentVersion.postAttachment.postItemId;
    const note = notes[postId];
    if (note) note.openPins += 1;
    else {
      notes[postId] = {
        postId,
        author: pin.authorName ?? "",
        text: pin.text,
        openPins: 1,
        createdAt: pin.createdAt.toISOString(),
      };
    }
  }
  for (const comment of comments) {
    const note = notes[comment.postItemId];
    if (!note) {
      notes[comment.postItemId] = {
        postId: comment.postItemId,
        author: comment.authorName ?? "",
        text: comment.text,
        openPins: 0,
        createdAt: comment.createdAt.toISOString(),
      };
    } else if (!note.text.trim() || new Date(comment.createdAt) > new Date(note.createdAt)) {
      note.text = comment.text;
      note.author = comment.authorName ?? note.author;
      note.createdAt = comment.createdAt.toISOString();
    }
  }
  return notes;
}

/** Por cliente: quanto já foi enviado, quanto voltou e quando o revisor abriu o link. */
export async function loadWaitingClients(overview: WorkspaceOverview): Promise<WaitingClient[]> {
  const waitingClients = overview.clients.filter((client) => client.counts.client > 0);
  if (waitingClients.length === 0) return [];

  const versionIds = waitingClients.map((client) => client.versionId).filter((id): id is string => Boolean(id));
  const invites = await prisma.clientInvite.findMany({
    where: { calendarVersionId: { in: versionIds }, status: "active", lastAccessAt: { not: null } },
    orderBy: { lastAccessAt: "desc" },
    select: { calendarVersionId: true, lastAccessAt: true, reviewer: { select: { name: true } } },
  });

  return waitingClients
    .map((client) => {
      const clientPosts = overview.posts.filter((post) => post.clientId === client.id);
      const waiting = clientPosts.filter((post) => post.state === "client");
      const answered = clientPosts.filter((post) => post.state === "ok" || post.state === "adjust");
      const oldest = waiting.reduce<string | null>((acc, post) => (!acc || post.movedAt < acc ? post.movedAt : acc), null);
      const invite = invites.find((item) => item.calendarVersionId === client.versionId);
      return {
        clientId: client.id,
        waiting: waiting.length,
        sent: waiting.length + answered.length,
        reviewed: answered.length,
        oldestSentAt: oldest,
        lastAccess: invite?.lastAccessAt ? { name: invite.reviewer.name, at: invite.lastAccessAt.toISOString() } : null,
      };
    })
    .sort((a, b) => (a.oldestSentAt ?? "").localeCompare(b.oldestSentAt ?? ""));
}

export async function loadActivity(organizationId: string, take = 8): Promise<ActivityItem[]> {
  const events = await prisma.postStatusEvent.findMany({
    where: { postItem: { calendarVersion: { client: { organizationId } } } },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      type: true,
      actorType: true,
      actorNameSnapshot: true,
      createdAt: true,
      postItem: {
        select: {
          id: true,
          title: true,
          calendarVersion: { select: { client: { select: { name: true, slug: true } } } },
        },
      },
    },
  });
  return events.map((event) => ({
    id: event.id,
    type: event.type,
    actor: event.actorNameSnapshot,
    actorType: event.actorType,
    postId: event.postItem.id,
    postTitle: event.postItem.title.trim(),
    clientName: event.postItem.calendarVersion.client.name,
    clientSlug: event.postItem.calendarVersion.client.slug,
    createdAt: event.createdAt.toISOString(),
  }));
}
