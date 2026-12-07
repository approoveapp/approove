"use client";

import { useState } from "react";
import { ArrowUp, Check, ExternalLink, Sparkles, Store, UsersRound, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTr } from "@/components/v2/use-tr";
import { PLAN_LIMITS, planLabel } from "@/lib/plan-limits";
import { planPrice, type PaidPlan } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import styles from "@/components/plan/plan.module.css";

const PAID_PLANS: PaidPlan[] = ["solo", "starter", "pro", "studio"];

export type PlanUsage = {
  key: "clients" | "members" | "aiImports";
  used: number;
  limit: number | null;
};

type Props = {
  canManageBilling: boolean;
  currentPlan: string;
  hasActiveSubscription: boolean;
  hasStripeCustomer: boolean;
  /** Nome grande do bloco: o plano, ou "Teste grátis". */
  heroName: string;
  /** Linhas curtas sob o nome: preço, renovação, dias de teste. */
  heroFacts: string[];
  usage: PlanUsage[];
  trialing: boolean;
};

const USAGE_ICON: Record<PlanUsage["key"], LucideIcon> = { clients: Store, members: UsersRound, aiImports: Sparkles };

export function BillingActions({
  canManageBilling,
  currentPlan,
  hasActiveSubscription,
  hasStripeCustomer,
  heroName,
  heroFacts,
  usage,
  trialing,
}: Props) {
  const { tr, locale } = useTr();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function openBilling(path: string, body?: unknown, key = path) {
    setLoading(key);
    setError("");

    try {
      const response = await fetch(path, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || tr("Erro ao abrir cobrança", "Unable to open billing"));
      }

      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : tr("Erro ao abrir cobrança", "Unable to open billing"));
    } finally {
      setLoading(null);
    }
  }

  const usageLabel = (key: PlanUsage["key"]) =>
    key === "clients"
      ? tr("Clientes", "Clients")
      : key === "members"
        ? tr("Usuários da agência", "Agency users")
        : tr("Importações com IA", "AI imports");

  const currentIndex = PAID_PLANS.indexOf(currentPlan as PaidPlan);

  return (
    <>
      <section className={styles.hero}>
        <div className={styles.left}>
          <div className={cn("a-eyebrow", styles.eyebrow)}>{tr("Plano atual", "Current plan")}</div>
          <div className={styles.name}>{heroName}</div>
          {heroFacts.length > 0 && (
            <div className={styles.sub}>
              {heroFacts.map((fact, index) => (
                <span key={fact}>
                  {index > 0 && " · "}
                  {fact}
                </span>
              ))}
            </div>
          )}
          <span className="a-grow" />
          {hasStripeCustomer && (
            <button
              type="button"
              className={styles.portal}
              disabled={!canManageBilling || loading !== null}
              onClick={() => openBilling("/api/billing/portal", undefined, "portal")}
            >
              <ExternalLink size={14} />
              {loading === "portal" ? tr("Abrindo…", "Opening…") : tr("Cobrança e notas", "Billing and invoices")}
            </button>
          )}
        </div>
        <div className={styles.right}>
          {usage.map((item) => {
            const Icon = USAGE_ICON[item.key];
            const ratio = item.limit ? Math.min(1, item.used / item.limit) : 0;
            const tone = item.limit !== null && item.used >= item.limit ? styles.coral : item.key === "aiImports" ? styles.ai : ratio >= 0.6 ? styles.amber : "";
            return (
              <div key={item.key} className={styles.um}>
                <div className={styles.umLabel}>
                  <Icon size={15} />
                  {usageLabel(item.key)}
                </div>
                <div className={styles.un}>
                  <b>{item.used}</b>
                  <span>{item.limit === null ? tr("sem limite", "unlimited") : tr(`de ${item.limit}`, `of ${item.limit}`)}</span>
                </div>
                <span
                  className={cn(styles.meter, tone)}
                  role="meter"
                  aria-label={usageLabel(item.key)}
                  aria-valuemin={0}
                  aria-valuemax={item.limit ?? item.used}
                  aria-valuenow={item.used}
                >
                  <i style={{ width: `${Math.round(ratio * 100)}%` }} />
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {!canManageBilling && (
        <p className="a-help">
          {tr("Apenas proprietários e administradores podem gerenciar cobrança.", "Only owners and admins can manage billing.")}
        </p>
      )}

      {error && (
        <div role="alert" className="a-banner items-center">
          <span className="min-w-0 flex-1">{error}</span>
          <button type="button" className="a-icon-btn sm" onClick={() => setError("")} aria-label={tr("Fechar", "Dismiss")}>
            <X size={14} />
          </button>
        </div>
      )}

      <div className={styles.changeHead}>
        <h2>{hasActiveSubscription ? tr("Mudar de plano", "Change plan") : tr("Escolher um plano", "Choose a plan")}</h2>
        <span>{tr("Revisores do cliente são ilimitados em todos.", "Client reviewers are unlimited on every plan.")}</span>
      </div>

      <div className={styles.grid}>
        {PAID_PLANS.map((plan, index) => {
          const name = planLabel(plan);
          const { price, period } = planPrice(plan, locale);
          const limits = PLAN_LIMITS[plan];
          const isCurrentPlan = currentPlan === plan;
          const opensPortal = hasActiveSubscription && !isCurrentPlan;
          const isUpgrade = hasActiveSubscription && currentIndex >= 0 && index > currentIndex;
          const busy = loading === plan;

          return (
            <div key={plan} className={cn("a-card", styles.pl, isCurrentPlan && styles.cur)}>
              <div className={styles.pn}>{name}</div>
              {isCurrentPlan && <span className={cn("a-chip plain a-c-ink", styles.tag)}>{tr("Seu plano", "Your plan")}</span>}
              <div className={styles.pp}>
                <b>{price}</b>
                <span>{period}</span>
              </div>
              <ul>
                <li>
                  <Store size={14} />
                  <span>
                    <b>{limits.clients}</b> {tr("clientes", "clients")}
                  </span>
                </li>
                <li>
                  <UsersRound size={14} />
                  <span>
                    <b>{limits.members}</b> {limits.members === 1 ? tr("usuário", "user") : tr("usuários", "users")}
                  </span>
                </li>
                <li>
                  <Sparkles size={14} />
                  <span>
                    <b>{limits.aiImports}</b> {tr("importações com IA", "AI imports")}
                  </span>
                </li>
              </ul>
              {isCurrentPlan ? (
                <span className={styles.current}>
                  <Check size={15} />
                  {tr("Plano atual", "Current plan")}
                </span>
              ) : (
                <Button
                  variant={isUpgrade && index === currentIndex + 1 ? "default" : "outline"}
                  className="w-full"
                  disabled={!canManageBilling || loading !== null}
                  onClick={() =>
                    opensPortal
                      ? openBilling("/api/billing/portal", undefined, plan)
                      : openBilling("/api/billing/checkout", { plan }, plan)
                  }
                >
                  {isUpgrade && <ArrowUp />}
                  {busy
                    ? tr("Abrindo…", "Opening…")
                    : opensPortal
                      ? isUpgrade
                        ? tr(`Subir para ${name}`, `Upgrade to ${name}`)
                        : tr(`Mudar para ${name}`, `Switch to ${name}`)
                      : tr(`Assinar ${name}`, `Subscribe to ${name}`)}
                </Button>
              )}
            </div>
          );
        })}
      </div>

      <p className="a-help">
        {trialing &&
          tr("Assinar durante o teste inicia a cobrança na hora e encerra o período grátis. ", "Subscribing during the trial starts billing right away and ends the free period. ")}
        {tr(
          "Ao descer de plano nada é apagado. Acima do limite, novos cadastros ficam bloqueados até reduzir o uso.",
          "Downgrading deletes nothing. Over the limit, new records are blocked until usage goes down."
        )}
      </p>
    </>
  );
}
