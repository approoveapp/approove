import { NextResponse } from "next/server";
import { localizedText } from "@/lib/locale";
import { getRequestLocale } from "@/lib/request-locale";
import { prisma } from "@/lib/prisma";
import { apiErrorResponse, databaseUnavailableResponse, isDatabaseUnavailable } from "@/lib/api-error";
import { requireActiveOrganization } from "@/lib/auth";
import { CLIENT_VISIBLE_PRODUCTION_STAGE } from "@/lib/client-content-boundary";
import { summarizeClientRelease } from "@/lib/client-release";
import { actorFromAuth, recordSubmittedForReview } from "@/lib/approval";

/**
 * Libera para o cliente, de uma vez, as publicações da versão que já têm copy.
 * Mesma regra de permissão da troca de etapa individual (PATCH /api/posts/[postId]).
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ clientSlug: string; versionId: string }> }
) {
  const locale = await getRequestLocale();
  try {
    const { user, organization } = await requireActiveOrganization();
    const { clientSlug, versionId } = await params;

    const calendarVersion = await prisma.calendarVersion.findFirst({
      where: {
        version: versionId,
        client: { slug: clientSlug, organizationId: organization.id },
      },
      select: { id: true },
    });

    if (!calendarVersion) {
      return NextResponse.json(
        { error: localizedText(locale, "Calendário não encontrado", "Calendar not found.") },
        { status: 404 }
      );
    }

    const candidates = await prisma.postItem.findMany({
      where: {
        calendarVersionId: calendarVersion.id,
        productionStage: { not: CLIENT_VISIBLE_PRODUCTION_STAGE },
      },
      select: { id: true, productionStage: true, copyText: true },
    });

    const summary = summarizeClientRelease(candidates);
    const previousStages = new Map(candidates.map((post) => [post.id, post.productionStage]));
    const actor = actorFromAuth({ isAgency: true, access: null, user });

    if (summary.releasableIds.length > 0) {
      await prisma.postItem.updateMany({
        where: {
          id: { in: summary.releasableIds },
          calendarVersionId: calendarVersion.id,
          productionStage: { not: CLIENT_VISIBLE_PRODUCTION_STAGE },
        },
        data: {
          productionStage: CLIENT_VISIBLE_PRODUCTION_STAGE,
          assignedAt: new Date(),
          assignedById: user.id,
        },
      });

      for (const postId of summary.releasableIds) {
        await recordSubmittedForReview({
          postItemId: postId,
          previousStage: previousStages.get(postId) ?? "draft_copy",
          nextStage: CLIENT_VISIBLE_PRODUCTION_STAGE,
          actor,
        });
      }
    }

    return NextResponse.json({
      released: summary.releasableIds.length,
      withoutCopy: summary.withoutCopy,
    });
  } catch (error) {
    const handled = apiErrorResponse(error, locale);
    if (handled) return handled;
    if (isDatabaseUnavailable(error)) {
      const { json, status } = databaseUnavailableResponse(locale);
      return NextResponse.json(json, { status });
    }
    console.error("Error releasing posts to client:", error);
    return NextResponse.json(
      { error: localizedText(locale, "Erro interno do servidor", "Internal server error.") },
      { status: 500 }
    );
  }
}
