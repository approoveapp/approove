import { NextRequest, NextResponse } from "next/server";
import { localizedText } from "@/lib/locale";
import { getRequestLocale } from "@/lib/request-locale";
import { prisma } from "@/lib/prisma";
import { canManageWorkspace, requireActiveOrganization } from "@/lib/auth";
import { findAgencyShareToken } from "@/lib/share-access";
import { apiErrorResponse } from "@/lib/api-error";
import { generateShareToken, randomSlugSuffix } from "@/lib/crypto-tokens";
import { clientFieldsSchema, slugSchema } from "@/lib/validation";
import { getPlanLimit, planAllows, planLabel, planLimitResponse } from "@/lib/plan-limits";
import { postState, type PostState } from "@/lib/post-state";
import { getEffectivePlan } from "@/lib/billing-access";

const createClientSchema = clientFieldsSchema.extend({ slug: slugSchema });

export async function GET() {
  const locale = await getRequestLocale();
  try {
    const { organization, membership } = await requireActiveOrganization();
    const canManage = canManageWorkspace(membership.role);

    const clients = await prisma.client.findMany({
      where: { organizationId: organization.id },
      include: {
        versions: {
          include: {
            posts: {
              select: {
                status: true,
                productionStage: true,
                scheduledAt: true,
                attachments: {
                  orderBy: { order: "asc" },
                  take: 1,
                  select: { versions: { orderBy: { version: "desc" }, take: 1, select: { url: true } } },
                },
              },
              orderBy: { scheduledAt: "asc" },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        reviewerLinks: {
          orderBy: { createdAt: "asc" },
          select: { reviewer: { select: { name: true, email: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const now = new Date();
    const clientsWithStats = await Promise.all(
      clients.map(async ({ reviewerLinks, ...client }) => {
        const latestVersion = client.versions[0];
        const posts = latestVersion?.posts || [];
        // Link da agência aprova como cliente: só quem gerencia recebe.
        const shareToken = canManage && latestVersion
          ? await findAgencyShareToken(latestVersion.id)
          : null;

        const counts: Record<PostState, number> = { copy: 0, design: 0, review: 0, client: 0, adjust: 0, ok: 0 };
        for (const post of posts) counts[postState(post)] += 1;

        // Capas das publicações mais próximas de hoje: as que vêm a seguir, depois as últimas que saíram.
        const withCover = posts.flatMap((post) => {
          const url = post.attachments[0]?.versions[0]?.url;
          return url ? [{ url, at: post.scheduledAt }] : [];
        });
        const upcoming = withCover.filter((item) => item.at >= now);
        const past = withCover.filter((item) => item.at < now).reverse();
        const covers = [...upcoming, ...past].slice(0, 4).map((item) => item.url);

        return {
          ...client,
          // A lista não precisa das publicações, só dos números acima.
          versions: client.versions.map((version) => ({ ...version, posts: undefined })),
          stats: {
            pending: posts.filter((p) => p.status === "pending").length,
            approved: posts.filter((p) => p.status === "approved").length,
            adjustments: posts.filter((p) => p.status === "adjustments").length,
            total: posts.length,
          },
          counts,
          covers,
          nextAt: posts.find((post) => post.scheduledAt >= now)?.scheduledAt ?? null,
          reviewers: reviewerLinks.map((link) => link.reviewer),
          latestToken: shareToken ?? undefined,
        };
      })
    );

    const plan = getEffectivePlan(organization);
    return NextResponse.json({
      clients: clientsWithStats,
      canManage,
      plan: { label: planLabel(plan), clientLimit: getPlanLimit(plan, "clients") },
    });
  } catch (error) {
    const handled = apiErrorResponse(error, locale);
    if (handled) return handled;
    console.error("Error fetching clients:", error);
    return NextResponse.json(
      { error: localizedText(locale, "Erro interno do servidor", "Internal server error.") },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const locale = await getRequestLocale();
  try {
    const { organization } = await requireActiveOrganization({ roles: ["owner", "admin"] });
    const data = createClientSchema.parse(await request.json());

    const ownSlug = await prisma.client.findFirst({
      where: { slug: data.slug, organizationId: organization.id },
      select: { id: true },
    });
    if (ownSlug) {
      return NextResponse.json(
        {
          error: localizedText(
            locale,
            "Você já tem um cliente com este slug",
            "You already have a client with this slug."
          ),
        },
        { status: 400 }
      );
    }

    // Slugs são globais (URL pública). Se outra agência já usa, um sufixo aleatório
    // evita conflito sem revelar que o slug existe.
    const takenElsewhere = await prisma.client.findUnique({
      where: { slug: data.slug },
      select: { id: true },
    });
    const slug = takenElsewhere ? `${data.slug}-${randomSlugSuffix()}` : data.slug;

    const plan = getEffectivePlan(organization);
    const clientCount = await prisma.client.count({
      where: { organizationId: organization.id },
    });
    if (!planAllows(plan, "clients", clientCount)) {
      return NextResponse.json(planLimitResponse(plan, "clients", clientCount, locale), { status: 403 });
    }

    const client = await prisma.client.create({
      data: {
        organizationId: organization.id,
        name: data.name,
        slug,
        cnpj: data.cnpj,
        address: data.address,
        website: data.website,
        instagram: data.instagram,
        facebook: data.facebook,
        linkedin: data.linkedin,
        versions: {
          create: {
            version: "v1",
            tokens: { create: { token: generateShareToken(), kind: "agency" } },
          },
        },
      },
    });

    // Contagem depois de criar: requisições simultâneas não furam o limite do plano.
    const countAfter = await prisma.client.count({
      where: { organizationId: organization.id },
    });
    if (!planAllows(plan, "clients", countAfter - 1)) {
      await prisma.client.delete({ where: { id: client.id } });
      return NextResponse.json(planLimitResponse(plan, "clients", countAfter - 1, locale), { status: 403 });
    }

    return NextResponse.json({ client });
  } catch (error) {
    const handled = apiErrorResponse(error, locale);
    if (handled) return handled;
    console.error("Error creating client:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
