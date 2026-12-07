"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ChevronDown, Loader2, Lock, MapPin, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClientAvatar } from "@/components/v2/avatars";
import { useShell } from "@/components/v2/shell-context";
import { useTr } from "@/components/v2/use-tr";
import { clientHref } from "@/lib/routes";
import { cn } from "@/lib/utils";
import styles from "@/components/clients/clients.module.css";

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const EXTRA_FIELDS = ["cnpj", "address", "website", "instagram", "facebook", "linkedin"] as const;
type ExtraField = (typeof EXTRA_FIELDS)[number];

export default function NewClientPage() {
  const { tr } = useTr();
  const router = useRouter();
  const { organization, clients } = useShell();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [extra, setExtra] = useState<Record<ExtraField, string>>({ cnpj: "", address: "", website: "", instagram: "", facebook: "", linkedin: "" });
  const [showExtra, setShowExtra] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; planLimit: boolean } | null>(null);
  const [host, setHost] = useState("approove.app");
  const [plan, setPlan] = useState<{ label: string; clientLimit: number | null } | null>(null);

  useEffect(() => {
    setHost(window.location.host);
    fetch("/api/clients")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => data?.plan && setPlan(data.plan))
      .catch(() => undefined);
  }, []);

  const effectiveSlug = slugTouched ? slug : slugify(name);
  const displayName = name.trim() || tr("Seu cliente", "Your client");
  const filledExtra = EXTRA_FIELDS.filter((field) => extra[field].trim()).length;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !effectiveSlug) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug: effectiveSlug, ...extra }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError({
          message: typeof data.error === "string" ? data.error : tr("Erro ao criar cliente", "Unable to create client"),
          planLimit: data.code === "PLAN_LIMIT_REACHED",
        });
        // Erro de validação pode estar num campo recolhido.
        if (filledExtra > 0) setShowExtra(true);
        return;
      }
      router.push(clientHref(data.client?.slug ?? effectiveSlug));
      router.refresh();
    } catch {
      setError({ message: tr("Erro de conexão. Tente novamente.", "Connection error. Please try again."), planLimit: false });
    } finally {
      setLoading(false);
    }
  };

  const extraInput = (field: ExtraField, label: string, placeholder: string, type = "text") => (
    <label className="a-field">
      <span className="a-label">{label}</span>
      <input
        className="a-input"
        type={type}
        inputMode={field === "cnpj" || field === "address" ? undefined : "url"}
        value={extra[field]}
        onChange={(event) => setExtra((previous) => ({ ...previous, [field]: event.target.value }))}
        placeholder={placeholder}
      />
    </label>
  );

  return (
    <main className="a-page">
      <div className={styles.nc}>
        <form onSubmit={handleSubmit} className={styles.ncForm}>
          <h1 className="a-h1">{tr("Novo cliente", "New client")}</h1>

          {error && (
            <div className="a-banner items-center" role="alert">
              <b className="a-grow">{error.message}</b>
              {error.planLimit && (
                <Link href="/dashboard/settings" className="whitespace-nowrap font-bold underline underline-offset-2">
                  {tr("Ver planos", "See plans")}
                </Link>
              )}
            </div>
          )}

          <label className="a-field">
            <span className="a-label">{tr("Nome do cliente", "Client name")}</span>
            <input
              className="a-input lg"
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={tr("Dona Flor Confeitaria", "Dona Flor Bakery")}
              maxLength={120}
              required
              autoFocus
            />
          </label>

          <label className="a-field">
            <span className="a-label">{tr("Endereço do link", "Link address")}</span>
            <span className={styles.slug}>
              <span className={styles.pre}>{host}/c/</span>
              <input
                className="a-input"
                name="slug"
                value={effectiveSlug}
                onChange={(event) => {
                  setSlugTouched(true);
                  setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"));
                }}
                placeholder="dona-flor"
                pattern="[a-z0-9\-]+"
                required
              />
            </span>
          </label>

          <div>
            <button
              type="button"
              className={cn(styles.disc, showExtra && styles.discOpen)}
              onClick={() => setShowExtra((open) => !open)}
              aria-expanded={showExtra}
            >
              <ReceiptText size={17} />
              <span className="a-grow">
                <span className="a-t1 block !text-[13.5px]">{tr("Dados fiscais e redes", "Tax details and social")}</span>
                <span className="a-t2 !mt-px">
                  {filledExtra > 0
                    ? filledExtra === 1
                      ? tr("1 campo preenchido", "1 field filled in")
                      : tr(`${filledExtra} campos preenchidos`, `${filledExtra} fields filled in`)
                    : tr("Opcional", "Optional")}
                </span>
              </span>
              <ChevronDown size={16} className={cn("transition-transform", showExtra && "rotate-180")} />
            </button>
            {showExtra && (
              <div className={styles.discBody}>
                <div className={styles.two}>
                  {extraInput("cnpj", tr("CNPJ", "Tax ID"), tr("00.000.000/0000-00", ""))}
                  {extraInput("website", tr("Site", "Website"), "https://")}
                </div>
                {extraInput("address", tr("Endereço", "Address"), "")}
                <div className={styles.two}>
                  {extraInput("instagram", "Instagram", "https://instagram.com/")}
                  {extraInput("facebook", "Facebook", "https://facebook.com/")}
                </div>
                {extraInput("linkedin", "LinkedIn", "https://linkedin.com/company/")}
              </div>
            )}
          </div>

          <div className={styles.ncFoot}>
            <Button type="submit" size="lg" disabled={loading || !name.trim() || !effectiveSlug}>
              {tr("Criar cliente", "Create client")}
              {loading ? <Loader2 className="animate-spin" /> : <ArrowRight />}
            </Button>
            <Button asChild variant="ghost" size="lg">
              <Link href="/dashboard/clients">{tr("Cancelar", "Cancel")}</Link>
            </Button>
            <span className="a-grow" />
            {plan?.clientLimit != null && (
              <span className="a-help whitespace-nowrap">
                {tr(`${clients.length} de ${plan.clientLimit} clientes no ${plan.label}`, `${clients.length} of ${plan.clientLimit} clients on ${plan.label}`)}
              </span>
            )}
          </div>
        </form>

        <aside className={styles.prev} aria-hidden="true">
          <div className="a-eyebrow a-trunc">{tr("O que o cliente recebe", "What the client gets")}</div>
          <div className={styles.browser}>
            <div className={styles.bar}>
              <i />
              <i />
              <i />
              <span className={styles.url}>
                <Lock size={11} className="shrink-0" />
                <span>
                  {host}/c/<b>{effectiveSlug || "…"}</b>
                </span>
              </span>
            </div>
            <div className={styles.pvBody}>
              <div className="a-row gap-2.5">
                <ClientAvatar name={displayName} seed={effectiveSlug || displayName} size={34} />
                <div className="a-grow">
                  <div className="a-t1 a-trunc">{displayName}</div>
                  <div className="a-t2 !mt-px">
                    <span className="a-trunc">{tr(`Enviado por ${organization.name}`, `Sent by ${organization.name}`)}</span>
                  </div>
                </div>
                <span className="a-chip a-c-amber plain max-sm:hidden">{tr("0 de 0 revisadas", "0 of 0 reviewed")}</span>
              </div>
              <div className={styles.pvGrid}>
                <span />
                <span />
                <span />
              </div>
              <div className="a-row gap-2">
                <span className="a-btn a-btn-outline sm min-w-0 flex-1">
                  <MapPin size={14} />
                  {tr("Pedir ajustes", "Request changes")}
                </span>
                <span className="a-btn a-btn-green sm min-w-0 flex-1">
                  <Check size={14} strokeWidth={2.4} />
                  {tr("Aprovar", "Approve")}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
