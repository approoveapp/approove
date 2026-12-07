import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { getRequestLocale } from "@/lib/request-locale";
import { localizedText } from "@/lib/locale";
import { InviteActions } from "./invite-actions";
import { privatePageMetadata } from "@/lib/seo";
import { Wordmark } from "@/components/v2/wordmark";
import s from "@/components/account/account.module.css";

export const metadata: Metadata = privatePageMetadata(
  "Convites pendentes",
  "Convites pendentes para o Approove."
);

export default async function PendingInvitesPage() {
  let user;
  try {
    user = await requireAuth();
  } catch {
    redirect("/login?callbackUrl=/convite");
  }

  const invites = await prisma.membership.findMany({
    where: { userId: user.id, acceptedAt: null },
    include: { organization: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });

  if (invites.length === 0) {
    redirect("/dashboard");
  }

  const locale = await getRequestLocale();
  const tr = (pt: string, en: string) => localizedText(locale, pt, en);

  return (
    <div className={s.plain}>
      <header className={s.plainTop}>
        <Wordmark size={22} />
        <span className="a-trunc text-[13px] text-[var(--muted-ink)]">{user.email}</span>
      </header>
      <main className={s.plainMain}>
        <div className={s.plainCard}>
          <div>
            <div className="a-eyebrow">{tr("Convite", "Invite")}</div>
            <h1 className={`${s.plainTitle} mt-2`}>
              {invites.length === 1
                ? tr(`${invites[0].organization.name} chamou você para o time`, `${invites[0].organization.name} invited you to the team`)
                : tr("Você tem convites para times", "You have team invites")}
            </h1>
            <p className={s.lede}>
              {tr(
                "Aceite para trabalhar no espaço da agência. Se recusar, você cria a sua própria agência.",
                "Accept to work in the agency's workspace. If you decline, you create your own agency."
              )}
            </p>
          </div>
          <InviteActions
            invites={invites.map((invite) => ({
              id: invite.id,
              organizationName: invite.organization.name,
              role: invite.role,
            }))}
            labels={{
              accept: tr("Aceitar", "Accept"),
              decline: tr("Recusar", "Decline"),
              admin: tr("Administrador", "Admin"),
              member: tr("Membro", "Member"),
              error: tr("Não foi possível responder ao convite.", "Unable to answer the invite."),
            }}
          />
        </div>
      </main>
    </div>
  );
}
