import { RotatingWord } from "@/components/landing/rotating-word";
import { Check } from "lucide-react";
import { HeroScroll } from "@/components/landing/hero-scroll";
import { Eyebrow, PillLink, TrialNote } from "@/components/landing/ui";
import { ApprovedBadge, ProductChrome } from "@/components/landing/product-frames";
import { amber, blue, cream, green, ink, purple } from "@/components/landing/tokens";
import { localizedText, type AppLocale } from "@/lib/locale";
import { foundingOfferLabel, type FoundingOffer } from "@/lib/founding-offer";
import { marketingPath } from "@/lib/marketing-routes";

function HeroHeadline({ locale }: { locale: AppLocale }) {
  const lines = locale === "pt-BR" ? [["Chega", "de", "aprovar"], ["posts", "pelo"]] : [["Stop", "approving"], ["posts", "on"]];
  const accent = locale === "pt-BR" ? ["WhatsApp.", "E-mail.", "Drive."] : ["email.", "Slack.", "WhatsApp.", "Drive."];
  let wordIndex = 0;

  return (
    <h1 className="max-w-6xl text-[clamp(3rem,min(10vw,15svh),8.5rem)] font-extrabold leading-[0.92] tracking-[-0.045em]">
      {lines.map((words, lineIdx) => (
        <span key={lineIdx} className="block">
          {words.map((word) => {
            const delay = 750 + wordIndex++ * 70;
            return (
              <span key={word} className="hero-mask mr-[0.22em] last:mr-0">
                <span className="hero-word" style={{ animationDelay: `${delay}ms` }}>
                  {word}
                </span>
              </span>
            );
          })}
        </span>
      ))}
      <span className="block">
        <span className="hero-mask">
          <span className="hero-word" style={{ animationDelay: `${750 + wordIndex * 70}ms`, color: blue }}>
            <RotatingWord words={accent} />
          </span>
        </span>
      </span>
    </h1>
  );
}

function HeroMock({ locale }: { locale: AppLocale }) {
  const tr = (pt: string, en: string) => localizedText(locale, pt, en);
  const muted = "rgba(27,25,23,0.6)";
  const flow = [tr("Calendário", "Calendar"), tr("Arte", "Creative"), tr("Comentário", "Comment"), tr("Aprovação", "Approval")];
  const activity = [
    { text: tr("Link enviado ao cliente", "Link sent to the client"), color: "rgba(27,25,23,0.3)" },
    { text: tr("João comentou na arte", "Emma commented on the creative"), color: amber },
    { text: tr("Versão 3 enviada, aprovação reiniciada", "Version 3 sent, approval reset"), color: blue },
    { text: tr("João aprovou a versão 3", "Emma approved version 3"), color: green },
  ];
  const days = [
    { day: "8", color: green },
    { day: "12", color: green },
    { day: "15", color: amber, live: true },
    { day: "19", color: "rgba(27,25,23,0.2)" },
    { day: "23", color: "rgba(27,25,23,0.2)" },
  ];

  return (
    <ProductChrome>
      <div data-hero-screen className="relative grid gap-6 p-6 sm:grid-cols-[1.5fr,1fr] sm:p-8">
        <div
          data-hero-canvas
          className="relative overflow-hidden rounded-2xl"
          style={{ background: `linear-gradient(135deg, ${blue} 0%, ${purple} 100%)` }}
        >
          <div className="aspect-[4/3] sm:aspect-[5/4]" />
          <span
            className="hero-wipe absolute inset-0"
            style={{ background: `linear-gradient(200deg, ${purple} 0%, ${blue} 75%)` }}
            aria-hidden
          />
          <span className="hero-logo absolute left-[9%] top-[12%] h-[13%] w-[10%] rounded-xl bg-white/85" aria-hidden />
          <div className="absolute inset-0 flex items-center justify-center" aria-hidden>
            <div className="space-y-2.5 text-center">
              <div className="mx-auto h-3.5 w-40 rounded-full bg-white/35" />
              <div className="mx-auto h-3.5 w-28 rounded-full bg-white/25" />
            </div>
          </div>
          <span
            data-hero-pin
            className="hero-pin lp-pin-pulse absolute left-[22%] top-[28%] flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold"
            style={{ backgroundColor: cream, color: ink }}
          >
            <span className="hero-pin-number">1</span>
            <Check className="hero-pin-check h-3.5 w-3.5" strokeWidth={3.5} aria-hidden />
          </span>
          <span
            className="hero-comment absolute left-[32%] top-[18%] max-w-[14rem] rounded-2xl rounded-bl-md px-3 py-2 text-[11px] font-semibold leading-snug"
            style={{ backgroundColor: cream, color: ink, boxShadow: "0 8px 20px rgba(0,0,0,.18)" }}
          >
            {tr("Aumentar o logo aqui.", "Make the logo larger here.")}
          </span>
          <span
            className="hero-version absolute right-4 top-4 rounded-full px-3 py-1 text-xs font-bold"
            style={{ backgroundColor: "rgba(27,25,23,0.75)", color: cream }}
          >
            <span data-v="current">{tr("Versão vigente", "Current version")}</span>
            <span data-v="2" aria-hidden>
              {tr("Versão 2", "Version 2")}
            </span>
            <span data-v="3" aria-hidden>
              {tr("Versão 3", "Version 3")}
            </span>
          </span>
          <span className="sr-only">{tr("Prévia de arte com pin de feedback", "Creative preview with a feedback pin")}</span>
        </div>
        <div className="flex flex-col gap-3">
          <p className="hero-flow text-[11px] font-bold uppercase tracking-[0.18em]">
            {flow.map((label, index) => (
              <span key={label}>
                {index > 0 && <span aria-hidden> → </span>}
                <span data-flow={index}>{label}</span>
              </span>
            ))}
          </p>
          <div className="grid">
            <div className="hero-pending col-start-1 row-start-1 flex flex-col gap-3" aria-hidden>
              <span
                className="inline-flex items-center gap-2 self-start rounded-full px-4 py-1.5 text-sm font-bold"
                style={{ backgroundColor: "rgba(255,178,0,0.22)", color: ink }}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: amber }} />
                {tr("Aguardando aprovação", "Awaiting approval")}
              </span>
              <span
                data-hero-approve
                className="hero-approve inline-flex items-center justify-center gap-1.5 rounded-2xl px-4 py-3.5 text-sm font-bold text-white"
                style={{ backgroundColor: green }}
              >
                <Check className="h-4 w-4" strokeWidth={3} />
                {tr("Aprovar esta versão", "Approve this version")}
              </span>
            </div>
            <div className="hero-approved col-start-1 row-start-1 flex flex-col gap-3">
              <ApprovedBadge locale={locale} />
              <div className="rounded-2xl p-3.5 text-[13px] leading-snug" style={{ backgroundColor: "rgba(27,25,23,0.05)" }}>
                <p className="mb-1 font-bold">{tr("João Silva", "Emma Clarke")}</p>
                <p style={{ color: muted }}>{tr("30 set · 14:32 · versão 3", "30 Sep · 14:32 · version 3")}</p>
              </div>
            </div>
          </div>
          <ul className="mt-1 space-y-2 text-[12px] font-semibold leading-snug" style={{ color: muted }}>
            {activity.map(({ text, color }, index) => (
              <li key={text} className="hero-activity flex items-center gap-2.5" data-activity={index}>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                {text}
              </li>
            ))}
          </ul>
          <div className="mt-auto grid grid-cols-5 gap-1.5 pt-2" aria-hidden>
            {days.map(({ day, color, live }) => (
              <div
                key={day}
                className="flex flex-col items-center gap-1.5 rounded-xl border py-2 text-[10px] font-bold"
                style={{ borderColor: "rgba(27,25,23,0.1)", color: "rgba(27,25,23,0.55)" }}
              >
                {day}
                <span className={`h-1.5 w-1.5 rounded-full ${live ? "hero-day-dot" : ""}`} style={{ backgroundColor: color }} />
              </div>
            ))}
          </div>
        </div>
        <span data-hero-cursor className="hero-cursor" aria-hidden>
          <svg width="22" height="24" viewBox="0 0 22 24" fill="none">
            <path d="M2 2l6.2 18.5 3-7.6 7.8-2.6L2 2z" fill={ink} stroke={cream} strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
          <span className="hero-cursor-tag" style={{ backgroundColor: blue }}>
            {tr("João · cliente", "Emma · client")}
          </span>
          <span className="hero-cursor-ring" />
        </span>
      </div>
    </ProductChrome>
  );
}

/** Legenda de cada passo da demo e trilho de progresso, visíveis só com o hero preso. */
function HeroCaptions({ locale }: { locale: AppLocale }) {
  const tr = (pt: string, en: string) => localizedText(locale, pt, en);
  const captions = [
    tr("Você envia um link.", "You send one link."),
    tr("O cliente comenta direto na arte.", "Your client comments right on the creative."),
    tr("Mudou a arte? A aprovação volta para o cliente.", "Changed the creative? The approval resets."),
    tr("Aprovado, com registro de quem, quando e qual versão.", "Approved, with a record of who, when and which version."),
  ];

  return (
    <div className="hero-captions">
      <div className="hero-caption-stack">
        {captions.map((text, index) => (
          <p key={text} className="hero-caption" data-caption={index}>
            {text}
          </p>
        ))}
      </div>
      <div className="hero-rail" aria-hidden>
        {[amber, blue, green].map((color, index) => (
          <span key={color} className="hero-rail-segment">
            <span style={{ backgroundColor: color, transform: `scaleX(var(--p${index + 1}, 0))` }} />
          </span>
        ))}
      </div>
    </div>
  );
}

export function FoundingOfferNote({ locale, offer, light = false }: { locale: AppLocale; offer: FoundingOffer; light?: boolean }) {
  const { headline, spots } = foundingOfferLabel(offer, locale);

  return (
    <p className="mt-3 inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold">
      <span className="rounded-full px-3 py-1" style={{ backgroundColor: light ? cream : ink, color: light ? ink : cream }}>
        {headline}
      </span>
      {spots && <span style={{ color: light ? "rgba(244,233,225,0.7)" : "rgba(27,25,23,0.6)" }}>{spots}</span>}
    </p>
  );
}

export function LandingHero({ locale, foundingOffer }: { locale: AppLocale; foundingOffer: FoundingOffer | null }) {
  const tr = (pt: string, en: string) => localizedText(locale, pt, en);

  return (
    <HeroScroll className="pb-24">
      <div data-hero-stage className="hero-stage">
        <div className="mx-auto max-w-7xl px-5 pt-10 sm:px-8 sm:pt-14">
          <div className="hero-text">
            <div className="fade-up" style={{ "--d": "550ms" } as React.CSSProperties}>
              <Eyebrow>{tr("Aprovação de conteúdo para social media e agências", "Client approval for social media managers and agencies")}</Eyebrow>
            </div>
            <div className="mt-6">
              <HeroHeadline locale={locale} />
            </div>
            <div className="mt-8 flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <p
                className="fade-up max-w-lg text-lg font-medium leading-snug"
                style={{ "--d": "1350ms", color: "rgba(27,25,23,0.65)" } as React.CSSProperties}
              >
                {tr(
                  "Envie o conteúdo para o cliente aprovar por um link e saiba exatamente qual versão ele aprovou. Mudou a arte ou a legenda? A aprovação volta para o cliente.",
                  "Send content to your client with one link and know exactly which version they approved. Change the creative or caption, and the approval resets."
                )}
              </p>
              <div className="fade-up flex flex-wrap items-center gap-3" style={{ "--d": "1500ms" } as React.CSSProperties}>
                <PillLink href="/signup">{tr("Testar grátis", "Start free trial")}</PillLink>
                <PillLink href={marketingPath("how", locale)} variant="outline">
                  {tr("Ver como funciona", "See how it works")}
                </PillLink>
              </div>
            </div>
            <div className="fade-up mt-4" style={{ "--d": "1650ms" } as React.CSSProperties}>
              <TrialNote>{tr("15 dias grátis · sem cartão", "15 days free · no credit card")}</TrialNote>
              {foundingOffer && <FoundingOfferNote locale={locale} offer={foundingOffer} />}
            </div>
          </div>
          <div data-hero-frame className="hero-frame mt-12">
            <div className="fade-up" style={{ "--d": "1750ms" } as React.CSSProperties}>
              <HeroMock locale={locale} />
            </div>
          </div>
        </div>
        <HeroCaptions locale={locale} />
      </div>
    </HeroScroll>
  );
}
