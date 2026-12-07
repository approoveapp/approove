import type { Metadata } from "next";
import { requireOrganization } from "@/lib/auth";
import { redirectForAuthError } from "@/lib/auth-redirect";
import { privatePageMetadata } from "@/lib/seo";

export const metadata: Metadata = privatePageMetadata("Primeiros passos", "Primeiros passos no Approove.");

/** Fora do grupo (admin): os primeiros passos ocupam a tela inteira, sem o menu do painel. */
export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  try {
    await requireOrganization();
  } catch (error) {
    redirectForAuthError(error);
  }
  return children;
}
