"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Check, Link2Off, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTr } from "@/components/v2/use-tr";
import { AuthAlert, AuthField, AuthTitle, PasswordInput, PasswordMeter, SubmitButton } from "@/components/account/auth-ui";
import s from "@/components/account/account.module.css";

type TokenState = "checking" | "valid" | "invalid";

function ResetPasswordForm() {
  const { tr } = useTr();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [tokenState, setTokenState] = useState<TokenState>("checking");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setTokenState("invalid");
      return;
    }

    fetch(`/api/auth/reset-password?token=${encodeURIComponent(token)}`)
      .then((res) => res.json())
      .then((data) => setTokenState(data.valid ? "valid" : "invalid"))
      .catch(() => setTokenState("invalid"));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError(tr("As senhas não coincidem", "Passwords don’t match"));
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error ?? tr("Erro ao redefinir senha. Tente novamente.", "Unable to reset password. Please try again."));
        return;
      }

      setDone(true);
      setTimeout(() => router.push("/login"), 2000);
    } catch {
      setError(tr("Erro ao redefinir senha. Tente novamente.", "Unable to reset password. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  if (tokenState === "checking") {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--muted-ink)]" />
      </div>
    );
  }

  if (tokenState === "invalid") {
    return (
      <>
        <span className={`${s.okIcon} ${s.warn}`}>
          <Link2Off size={22} aria-hidden="true" />
        </span>
        <AuthTitle
          title={tr("Link inválido ou expirado", "Invalid or expired link")}
          lede={tr("Este link de redefinição não é mais válido. Solicite um novo para continuar.", "This reset link is no longer valid. Request a new one to continue.")}
        />
        <Button asChild size="lg" className="w-full">
          <Link href="/forgot-password">{tr("Solicitar novo link", "Request a new link")}</Link>
        </Button>
      </>
    );
  }

  if (done) {
    return (
      <>
        <span className={s.okIcon}>
          <Check size={22} strokeWidth={2.6} aria-hidden="true" />
        </span>
        <AuthTitle title={tr("Senha redefinida!", "Password reset!")} lede={tr("Redirecionando para o login...", "Redirecting to login...")} />
      </>
    );
  }

  return (
    <>
      <AuthTitle
        title={tr("Escolha uma nova senha", "Choose a new password")}
        lede={tr("Sua nova senha deve ter pelo menos 8 caracteres.", "Your new password must be at least 8 characters.")}
      />

      <form onSubmit={handleSubmit}>
        {error && <AuthAlert>{error}</AuthAlert>}

        <AuthField label={tr("Nova senha", "New password")} htmlFor="password">
          <PasswordInput
            id="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            disabled={loading}
          />
          <PasswordMeter value={password} />
        </AuthField>

        <AuthField label={tr("Confirmar nova senha", "Confirm new password")} htmlFor="confirmPassword">
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            minLength={8}
            disabled={loading}
          />
        </AuthField>

        <SubmitButton loading={loading} loadingLabel={tr("Redefinindo...", "Resetting...")}>
          {tr("Redefinir senha", "Reset password")}
        </SubmitButton>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
