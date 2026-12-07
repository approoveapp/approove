"use client";

import { Suspense, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useTr } from "@/components/v2/use-tr";
import { googleAuthErrorMessage } from "@/lib/google-auth";
import { safeCallbackUrl } from "@/lib/safe-redirect";
import {
  AuthAlert,
  AuthField,
  AuthInput,
  AuthTitle,
  GoogleButton,
  OrDivider,
  PasswordInput,
  SubmitButton,
} from "@/components/account/auth-ui";
import s from "@/components/account/account.module.css";

function LoginForm() {
  const { tr } = useTr();
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = safeCallbackUrl(searchParams.get("callbackUrl"));
  const oauthError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError(
          result.code === "rate_limited"
            ? tr("Muitas tentativas. Aguarde alguns minutos.", "Too many attempts. Wait a few minutes.")
            : tr("Email ou senha incorretos", "Incorrect email or password")
        );
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch {
      setError(tr("Erro ao fazer login. Tente novamente.", "Unable to log in. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setError("");
    try {
      const result = await signIn("google", { callbackUrl, redirect: false });
      if (result?.error) {
        setError(googleAuthErrorMessage(result.error, tr));
        setGoogleLoading(false);
        return;
      }
      if (result?.url) {
        window.location.href = result.url;
        return;
      }
      setGoogleLoading(false);
    } catch {
      setError(tr("Não foi possível entrar com o Google.", "Unable to continue with Google."));
      setGoogleLoading(false);
    }
  };

  const visibleError = error || (oauthError ? googleAuthErrorMessage(oauthError, tr) : "");

  return (
    <>
      <AuthTitle title={tr("Entrar", "Log in")} />

      {visibleError && <AuthAlert>{visibleError}</AuthAlert>}

      <GoogleButton loading={googleLoading} disabled={loading} onClick={handleGoogleSignIn} />
      <OrDivider>{tr("ou com e-mail", "or with email")}</OrDivider>

      <form onSubmit={handleSubmit}>
        <AuthField label="Email" htmlFor="email">
          <AuthInput
            id="email"
            type="email"
            autoComplete="email"
            placeholder={tr("voce@agencia.com.br", "you@agency.com")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={loading}
          />
        </AuthField>

        <AuthField
          label={tr("Senha", "Password")}
          htmlFor="password"
          aside={
            <Link href="/forgot-password" className="a-link text-[12.5px]">
              {tr("Esqueci a senha", "Forgot password")}
            </Link>
          }
        >
          <PasswordInput
            id="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={loading}
          />
        </AuthField>

        <SubmitButton loading={loading} disabled={googleLoading} loadingLabel={tr("Entrando...", "Logging in...")}>
          {tr("Entrar", "Log in")}
        </SubmitButton>
      </form>

      <p className={s.switch}>
        {tr("Ainda não tem conta?", "No account yet?")}{" "}
        <Link href="/signup" className="a-link">
          {tr("Testar grátis por 15 dias", "Try it free for 15 days")}
        </Link>
      </p>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
