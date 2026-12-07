"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { ArrowRight, Check, Hourglass, Loader2, Lock, PauseCircle, Sparkles, Tag, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/v2/wordmark";
import s from "./subscribe.module.css";
import { localizedText, type AppLocale } from "@/lib/locale";
import { PLAN_LIMITS } from "@/lib/plan-limits";
import { planPrice, type PaidPlan } from "@/lib/pricing";
import type { AccessKind } from "@/lib/billing-access";

type SubscribeCopyKind = Extract<AccessKind, "trial_active" | "trial_expired" | "subscription_inactive">;

type Props = {
  locale: AppLocale;
  organizationName: string;
  canManageBilling: boolean;
  copyKind: SubscribeCopyKind;
  /** Already-worded founding offer, or null when there is none. */
  foundingOffer?: { headline: string; spots: string | null } | null;
  /** What the organization already holds, to point at the plan that fits. */
  usage?: { clients: number; members: number; posts: number };
};

const PLAN_ORDER: PaidPlan[] = ["solo", "starter", "pro", "studio"];

export function SubscribePlans({
  locale,
  organizationName,
  canManageBilling,
  copyKind,
  foundingOffer = null,
  usage = { clients: 0, members: 1, posts: 0 },
}: Props) {
  const tr = (pt: string, en: string) => localizedText(locale, pt, en);
  const [loading, setLoading] = useState<PaidPlan | null>(null);
  const [error, setError] = useState<string | null>(null);

  const plans: Array<{ id: PaidPlan; name: string; description: string }> = [
    { id: "solo", name: "Solo", description: tr("Para freelancers com os primeiros clientes", "For freelancers with their first clients") },
    { id: "starter", name: "Starter", description: tr("Para uma carteira em formação", "For a client roster taking shape") },
    { id: "pro", name: "Pro", description: tr("Para agências em crescimento", "For growing agencies") },
    { id: "studio", name: "Studio", description: tr("Para operações com muitos clientes", "For operations with many clients") },
  ];

  const fits = (plan: PaidPlan) => {
    const limits = PLAN_LIMITS[plan];
    return (limits.clients === null || usage.clients <= limits.clients) && (limits.members === null || usage.members <= limits.members);
  };
  // With real usage the smallest plan that holds it is the one to point at; an empty account sees the usual pick.
  const hasUsage = usage.clients > 0;
  const fitPlan = hasUsage ? PLAN_ORDER.find(fits) ?? null : null;
  const highlighted: PaidPlan = fitPlan ?? (hasUsage ? "studio" : "pro");

  const count = (value: number | null, singular: string, plural: string, unlimited: string) =>
    value === null ? (
      unlimited
    ) : (
      <>
        <b>{value}</b> {value === 1 ? singular : plural}
      </>
    );

  const kept =
    usage.clients > 0
      ? tr(
          `${usage.clients === 1 ? "Seu cliente" : `Seus ${usage.clients} clientes`} e ${usage.posts === 1 ? "1 publicação" : `${usage.posts} publicações`} estão guardados.`,
          `Your ${usage.clients === 1 ? "client" : `${usage.clients} clients`} and ${usage.posts === 1 ? "1 post" : `${usage.posts} posts`} are safe.`
        )
      : null;

  async function startCheckout(plan: PaidPlan) {
    setLoading(plan);
    setError(null);

    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, from: "paywall" }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || tr("Erro ao iniciar o checkout", "Unable to start checkout"));
      }

      window.location.assign(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Erro ao iniciar o checkout", "Unable to start checkout"));
      setLoading(null);
    }
  }

  return (
    <div className={s.sub}>
      <header className={s.top}>
        <Wordmark size={22} />
        <div className={s.who}>
          <span className="a-trunc hidden text-[var(--muted-ink)] sm:inline">{organizationName}</span>
          <Button variant="ghost" size="sm" onClick={() => signOut({ callbackUrl: "/login" })}>
            {tr("Sair", "Log out")}
          </Button>
        </div>
      </header>

      <main className={s.main}>
        {canManageBilling ? (
          <>
            {copyKind === "trial_expired" ? (
              <span className="a-chip a-c-amber">
                <Hourglass size={13} strokeWidth={2} aria-hidden="true" />
                {tr("Seu teste de 15 dias terminou", "Your 15-day trial has ended")}
              </span>
            ) : copyKind === "subscription_inactive" ? (
              <span className="a-chip a-c-coral">
                <PauseCircle size={13} strokeWidth={2} aria-hidden="true" />
                {tr("Assinatura inativa", "Subscription inactive")}
              </span>
            ) : (
              <span className="a-chip a-c-blue">
                <Hourglass size={13} strokeWidth={2} aria-hidden="true" />
                {tr("Teste grátis em andamento", "Free trial in progress")}
              </span>
            )}
            <h1 className={s.title}>
              {copyKind === "trial_active"
                ? tr("Escolha seu plano", "Choose your plan")
                : copyKind === "trial_expired"
                  ? tr("Escolha um plano para continuar.", "Choose a plan to continue.")
                  : tr("Reative sua assinatura", "Reactivate your subscription")}
            </h1>
            <p className={s.lede}>
              {copyKind === "trial_active"
                ? tr(
                    "O teste de 15 dias não pede cartão e segue com os limites do Starter. Escolher um plano agora inicia a cobrança e encerra o período grátis.",
                    "The 15-day trial does not ask for a card and uses Starter limits. Choosing a plan now starts billing and ends the free period."
                  )
                : copyKind === "trial_expired"
                  ? kept ?? tr("Escolha um plano para continuar com seus clientes, calendários e aprovações.", "Choose a plan to keep your clients, calendars, and approvals.")
                  : kept
                    ? tr(`${kept} Escolha um plano para recuperar o acesso.`, `${kept} Choose a plan to restore access.`)
                    : tr("Escolha um plano para recuperar o acesso. Nada é apagado.", "Choose a plan to restore access. Nothing is deleted.")}
            </p>
            {foundingOffer && (
              <p className={s.offer}>
                <span className="a-chip a-c-ink">
                  <Tag size={12} aria-hidden="true" />
                  {foundingOffer.headline}
                </span>
                {foundingOffer.spots && <span>{foundingOffer.spots}</span>}
                <span>{tr("O desconto entra automaticamente no checkout.", "The discount applies automatically at checkout.")}</span>
              </p>
            )}

            {error && (
              <div role="alert" className="a-banner mt-2 items-center">
                <TriangleAlert size={16} className="shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className={s.grid}>
              {plans.map((plan) => {
                const { price, period } = planPrice(plan.id, locale);
                const limits = PLAN_LIMITS[plan.id];
                const pop = plan.id === highlighted;
                const tooSmall = hasUsage && !fits(plan.id);

                return (
                  <div key={plan.id} className={`${s.plan} ${pop ? s.pop : ""}`}>
                    {pop && (
                      <span className={s.fit}>
                        <Check size={12} strokeWidth={3} aria-hidden="true" />
                        {fitPlan ? tr("Cabe no seu uso", "Fits your usage") : hasUsage ? tr("O maior plano", "The largest plan") : tr("Popular", "Popular")}
                      </span>
                    )}
                    <div>
                      <h2 className={s.name}>{plan.name}</h2>
                      <p className={s.desc}>{plan.description}</p>
                    </div>
                    <div className={s.price}>
                      <b>{price}</b>
                      <span>{period}</span>
                    </div>
                    <ul className={s.feats}>
                      <li>
                        <Check size={15} strokeWidth={2.4} aria-hidden="true" />
                        <span>{count(limits.clients, tr("cliente", "client"), tr("clientes", "clients"), tr("Clientes ilimitados", "Unlimited clients"))}</span>
                      </li>
                      <li>
                        <Check size={15} strokeWidth={2.4} aria-hidden="true" />
                        <span>
                          {count(limits.members, tr("usuário da agência", "agency user"), tr("usuários da agência", "agency users"), tr("Usuários ilimitados", "Unlimited users"))}
                        </span>
                      </li>
                      <li className={s.ai}>
                        <Sparkles size={15} strokeWidth={2.2} aria-hidden="true" />
                        <span>
                          {count(limits.aiImports, tr("importação com IA", "AI import"), tr("importações com IA", "AI imports"), tr("Importações com IA ilimitadas", "Unlimited AI imports"))}
                        </span>
                      </li>
                      <li>
                        <Check size={15} strokeWidth={2.4} aria-hidden="true" />
                        <span>{tr("Revisores ilimitados", "Unlimited reviewers")}</span>
                      </li>
                    </ul>
                    {tooSmall && (
                      <span className={s.small}>
                        <TriangleAlert size={13} aria-hidden="true" />
                        {tr("Menor que o seu uso", "Smaller than your usage")}
                      </span>
                    )}
                    <Button
                      size="lg"
                      className={`w-full ${pop ? s.popBtn : ""}`}
                      variant={pop ? "default" : "outline"}
                      disabled={loading !== null}
                      onClick={() => startCheckout(plan.id)}
                    >
                      {loading === plan.id && <Loader2 className="animate-spin" />}
                      {tr(`Assinar o ${plan.name}`, `Subscribe to ${plan.name}`)}
                      {pop && loading !== plan.id && <ArrowRight />}
                    </Button>
                  </div>
                );
              })}
            </div>
            <p className={s.help}>{tr("Pagamento pelo Stripe. Cancele quando quiser.", "Payment by Stripe. Cancel anytime.")}</p>
          </>
        ) : (
          <div className={s.locked}>
            <span className={s.lockIc}>
              <Lock size={22} aria-hidden="true" />
            </span>
            <h1 className="a-h1">{tr("Assinatura necessária", "Subscription required")}</h1>
            <p className={s.lede}>
              {tr(
                `A organização ${organizationName} ainda não tem uma assinatura ativa. Peça ao proprietário ou administrador para ativar um plano.`,
                `${organizationName} doesn't have an active subscription yet. Ask the owner or an admin to activate a plan.`
              )}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
