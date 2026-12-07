import { redirect } from "next/navigation";
import { CircleAlert, CircleCheck } from "lucide-react";
import { canManageWorkspace, requireOrganization } from "@/lib/auth";
import { BillingActions, type PlanUsage } from "./billing-actions";
import { getAccessState, getEffectivePlan } from "@/lib/billing-access";
import { importFeatureEnabled } from "@/lib/import/feature";
import { countMonthlyImports } from "@/lib/import/jobs";
import { localizedText } from "@/lib/locale";
import { getPlanLimit, planLabel } from "@/lib/plan-limits";
import { prisma } from "@/lib/prisma";
import { getRequestLocale } from "@/lib/request-locale";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ billing?: string | string[] }>;
}) {
  try {
    const [{ membership, organization }, locale, params] = await Promise.all([
      requireOrganization(),
      getRequestLocale(),
      searchParams,
    ]);
    const tr = (pt: string, en: string) => localizedText(locale, pt, en);
    const canManageBilling = canManageWorkspace(membership.role);
    // Configurações da organização são de owner/admin.
    if (!canManageBilling) {
      redirect("/dashboard");
    }

    const aiEnabled = importFeatureEnabled();
    const [clientCount, memberCount, aiUsed] = await Promise.all([
      prisma.client.count({ where: { organizationId: organization.id } }),
      prisma.membership.count({ where: { organizationId: organization.id } }),
      aiEnabled ? countMonthlyImports(organization.id) : Promise.resolve(0),
    ]);

    const access = getAccessState(organization);
    const plan = getEffectivePlan(organization);
    const usage: PlanUsage[] = [
      { key: "clients", used: clientCount, limit: getPlanLimit(plan, "clients") },
      { key: "members", used: memberCount, limit: getPlanLimit(plan, "members") },
      ...(aiEnabled ? [{ key: "aiImports" as const, used: aiUsed, limit: getPlanLimit(plan, "aiImports") }] : []),
    ];

    const trialing = access.kind === "trial_active";
    const days = access.daysLeft ?? 0;
    const periodEnd = organization.currentPeriodEnd
      ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(organization.currentPeriodEnd)
      : null;

    let heroName = planLabel(organization.plan);
    const heroFacts: string[] = [];
    if (trialing) {
      heroName = tr("Teste grátis", "Free trial");
      heroFacts.push(
        days === 1 ? tr("1 dia restante", "1 day left") : tr(`${days} dias restantes`, `${days} days left`),
        tr(`limites do ${planLabel(plan)}`, `${planLabel(plan)} limits`)
      );
    } else if (access.kind === "subscription_active") {
      if (periodEnd) heroFacts.push(tr(`ciclo atual até ${periodEnd}`, `current period ends ${periodEnd}`));
    } else if (access.kind === "subscription_grace") {
      heroFacts.push(tr("pagamento pendente", "payment pending"));
    } else if (access.kind === "trial_expired") {
      heroFacts.push(tr("teste encerrado", "trial ended"));
    } else {
      heroFacts.push(tr("sem assinatura ativa", "no active subscription"));
    }

    const billing = Array.isArray(params.billing) ? params.billing[0] : params.billing;

    return (
      <main className="a-page">
        <div className="a-page-head">
          <div className="min-w-0">
            <h1 className="a-h1">{tr("Plano e cobrança", "Plan and billing")}</h1>
            <p className="a-lede a-trunc">{organization.name}</p>
          </div>
        </div>

        {billing === "success" && (
          <div role="status" className="a-banner ok items-center">
            <CircleCheck size={16} className="shrink-0" />
            <span>
              <b>{tr("Assinatura confirmada.", "Subscription confirmed.")}</b>
            </span>
          </div>
        )}
        {billing === "cancelled" && (
          <div role="status" className="a-banner info items-center">
            <CircleAlert size={16} className="shrink-0" />
            <span>{tr("Pagamento não concluído. Nada foi cobrado.", "Checkout not completed. Nothing was charged.")}</span>
          </div>
        )}
        {access.kind === "subscription_grace" && (
          <div role="alert" className="a-banner warn items-center">
            <CircleAlert size={16} className="shrink-0" />
            <span>
              <b>{tr("O último pagamento falhou.", "The last payment failed.")}</b>{" "}
              {tr("Atualize o cartão em Cobrança e notas para manter o acesso.", "Update your card under Billing and invoices to keep access.")}
            </span>
          </div>
        )}

        <BillingActions
          canManageBilling={canManageBilling}
          currentPlan={organization.plan}
          hasActiveSubscription={Boolean(
            organization.stripeSubscriptionId &&
              organization.subscriptionStatus !== "canceled" &&
              organization.subscriptionStatus !== "incomplete_expired"
          )}
          hasStripeCustomer={Boolean(organization.stripeCustomerId)}
          heroName={heroName}
          heroFacts={heroFacts}
          usage={usage}
          trialing={trialing}
        />
      </main>
    );
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      redirect("/login");
    }
    throw error;
  }
}
