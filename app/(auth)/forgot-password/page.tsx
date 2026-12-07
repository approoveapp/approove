"use client";

import { useState } from "react";
import { MailCheck } from "lucide-react";
import { useTr } from "@/components/v2/use-tr";
import { AuthAlert, AuthBack, AuthField, AuthInput, AuthTitle, SubmitButton } from "@/components/account/auth-ui";
import s from "@/components/account/account.module.css";

export default function ForgotPasswordPage() {
  const { tr } = useTr();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? tr("Erro ao solicitar redefinição. Tente novamente.", "Unable to request a reset. Please try again."));
        return;
      }

      setSent(true);
    } catch {
      setError(tr("Erro ao solicitar redefinição. Tente novamente.", "Unable to request a reset. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <>
        <span className={`${s.okIcon} ${s.mail}`}>
          <MailCheck size={22} aria-hidden="true" />
        </span>
        <AuthTitle
          title={tr("Verifique seu e-mail", "Check your email")}
          lede={
            <>
              {tr("Se", "If")} <b>{email}</b>{" "}
              {tr(
                "estiver cadastrado, enviamos um link para redefinir sua senha. O link expira em 1 hora.",
                "is registered, we sent a password reset link. It expires in 1 hour."
              )}
            </>
          }
        />
        <AuthBack href="/login">{tr("Voltar para o login", "Back to login")}</AuthBack>
      </>
    );
  }

  return (
    <>
      <AuthBack href="/login">{tr("Voltar", "Back")}</AuthBack>
      <AuthTitle
        title={tr("Esqueceu a senha?", "Forgot your password?")}
        lede={tr("Mandamos um link para você criar outra.", "We'll send a link so you can create a new one.")}
      />

      <form onSubmit={handleSubmit}>
        {error && <AuthAlert>{error}</AuthAlert>}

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

        <SubmitButton loading={loading} loadingLabel={tr("Enviando...", "Sending...")}>
          {tr("Enviar link", "Send link")}
        </SubmitButton>
      </form>
    </>
  );
}
