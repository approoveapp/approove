import type { Metadata } from "next";
import { AppShell } from "@/components/v2/app-shell";
import { ShellProvider, type ShellData } from "@/components/v2/shell-context";
import { TrialBanner } from "@/components/trial-banner";
import { canManageWorkspace, requireOrganization } from "@/lib/auth";
import { redirectForAuthError } from "@/lib/auth-redirect";
import { getAccessState, getEffectivePlan } from "@/lib/billing-access";
import { getPlanLimit, planLabel } from "@/lib/plan-limits";
import { importFeatureEnabled } from "@/lib/import/feature";
import { countMonthlyImports } from "@/lib/import/jobs";
import { loadWorkspaceOverview } from "@/lib/workspace-overview";
import { getRequestLocale } from "@/lib/request-locale";
import { localizedText } from "@/lib/locale";
import { privatePageMetadata } from "@/lib/seo";

export const metadata: Metadata = privatePageMetadata("Approove", "Painel Approove.", {
  absoluteTitle: true,
});

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let context;
  try {
    context = await requireOrganization();
  } catch (error) {
    redirectForAuthError(error);
  }
  const { user, membership, organization } = context;
  const canManage = canManageWorkspace(membership.role);
  const locale = await getRequestLocale();
  const plan = getEffectivePlan(organization);
  const aiEnabled = importFeatureEnabled();

  const [overview, aiUsed] = await Promise.all([
    loadWorkspaceOverview(organization.id, user.id, canManage),
    aiEnabled ? countMonthlyImports(organization.id) : Promise.resolve(0),
  ]);

  const shell: ShellData = {
    user: { id: user.id, name: user.name ?? null, email: user.email ?? "", image: user.image ?? null },
    organization: {
      name: organization.name,
      planLabel:
        getAccessState(organization).kind === "trial_active"
          ? localizedText(locale, "Teste grátis", "Free trial")
          : planLabel(plan),
    },
    canManage,
    clients: overview.clients.map((client) => ({
      id: client.id,
      slug: client.slug,
      name: client.name,
      version: client.version,
      adjust: client.counts.adjust,
      waiting: client.counts.client,
    })),
    posts: overview.posts.map((post) => ({
      id: post.id,
      title: post.title,
      clientId: post.clientId,
      scheduledAt: post.scheduledAt,
    })),
    needsYou: overview.needsYou.length,
    aiImports: aiEnabled ? { used: aiUsed, limit: getPlanLimit(plan, "aiImports") } : null,
  };

  return (
    <ShellProvider value={shell}>
      <AppShell topbarExtra={<TrialBanner />}>{children}</AppShell>
    </ShellProvider>
  );
}
