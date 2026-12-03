import { LandingClientExperience } from "@/components/landing/client-experience";
import { HowToJsonLd } from "@/components/landing/how-to-json-ld";
import { LandingIntegrity, LandingRoles } from "@/components/landing/integrity";
import { MarketingPageIntro } from "@/components/landing/page-intro";
import { MarketingShell } from "@/components/landing/shell";
import { LandingWorkflow } from "@/components/landing/workflow";
import { getAppBaseUrl } from "@/lib/app-url";
import { importFeatureEnabled } from "@/lib/import/feature";
import { marketingPageMetadata } from "@/lib/seo";

export function generateMetadata() {
  return marketingPageMetadata({
    locale: "pt-BR",
    baseUrl: getAppBaseUrl(),
    pathPt: "/como-funciona",
    pathEn: "/en/how-it-works",
    titlePt: "Como funciona - Approove",
    titleEn: "How client content approval works | Approove",
    descriptionPt:
      "A agência organiza o calendário, compartilha por link e o cliente aprova por ali. O Approove registra quem aprovou, quando e em qual versão.",
    descriptionEn:
      "How client content approval works: the agency organizes the calendar, shares it by link, and the client reviews there. Approove records who approved, when, and which version.",
  });
}

export default function ComoFuncionaPage() {
  return (
    <MarketingShell locale="pt-BR" page="how" aiImport={importFeatureEnabled()}>
      <HowToJsonLd locale="pt-BR" />
      <MarketingPageIntro
        eyebrow="Como funciona"
        title="Como funciona a aprovação de conteúdo no Approove"
        description="A equipe produz com notas e etapas internas que o cliente não vê. O cliente abre um link, comenta, marca pontos na arte e aprova. A decisão fica registrada na versão vigente da arte e da legenda."
      />
      <LandingWorkflow locale="pt-BR" />
      <LandingClientExperience locale="pt-BR" />
      <LandingIntegrity locale="pt-BR" />
      <LandingRoles locale="pt-BR" />
    </MarketingShell>
  );
}
