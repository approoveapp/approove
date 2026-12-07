import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { getRequestLocale } from "@/lib/request-locale";
import { authMetadataForPath } from "@/lib/seo";
import { Wordmark } from "@/components/v2/wordmark";
import { AuthScene } from "@/components/account/auth-scene";
import { AuthFooter } from "@/components/account/auth-ui";
import s from "@/components/account/account.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const pathname = (await headers()).get("x-approove-pathname") ?? "";
  const locale = await getRequestLocale();
  return authMetadataForPath(pathname, locale);
}

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getRequestLocale();

  return (
    <div className={s.auth}>
      <div className={s.left}>
        <Link href="/" className={s.brand}>
          <Wordmark size={22} />
        </Link>
        <div className={s.form}>{children}</div>
        <AuthFooter />
      </div>
      <AuthScene locale={locale} />
    </div>
  );
}
