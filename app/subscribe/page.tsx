import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireOrganization } from "@/lib/auth";
import { redirectForAuthError } from "@/lib/auth-redirect";
import { shouldRedirectFromSubscribe, subscribeCopyKind } from "@/lib/billing-access";
import { getBillingLocale } from "@/lib/request-locale";
import { foundingOfferLabel, getFoundingOffer } from "@/lib/founding-offer";
import { SubscribePlans } from "./subscribe-plans";
import { privatePageMetadata } from "@/lib/seo";

export const metadata: Metadata = privatePageMetadata("Assinar", "Escolha um plano Approove.");

export default async function SubscribePage() {
  let context;

  try {
    context = await requireOrganization();
  } catch (error) {
    redirectForAuthError(error);
  }

  const { membership, organization } = context;

  if (shouldRedirectFromSubscribe(organization)) {
    redirect("/dashboard");
  }

  const locale = await getBillingLocale();
  const canManageBilling =
    membership.role === "owner" || membership.role === "admin";
  const [foundingOffer, clients, members, posts] = await Promise.all([
    getFoundingOffer(),
    prisma.client.count({ where: { organizationId: organization.id } }),
    prisma.membership.count({ where: { organizationId: organization.id } }),
    prisma.postItem.count({ where: { calendarVersion: { client: { organizationId: organization.id } } } }),
  ]);

  return (
    <SubscribePlans
      locale={locale}
      organizationName={organization.name}
      canManageBilling={canManageBilling}
      copyKind={subscribeCopyKind(organization)}
      foundingOffer={foundingOffer ? foundingOfferLabel(foundingOffer, locale) : null}
      usage={{ clients, members, posts }}
    />
  );
}
