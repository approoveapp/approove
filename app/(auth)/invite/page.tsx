"use client";

import { Suspense } from "react";
import { useState, useRef, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { safeCallbackUrl } from "@/lib/safe-redirect";
import { ArrowLeft, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTr } from "@/components/v2/use-tr";
import { AuthAlert, AuthField, AuthTitle } from "@/components/account/auth-ui";
import s from "@/components/account/account.module.css";

function InviteForm() {
  const router = useRouter();
  const { tr } = useTr();
  const searchParams = useSearchParams();
  const emailParam = searchParams.get("email") || "";
  const callbackUrl = safeCallbackUrl(searchParams.get("callbackUrl"));

  const [email] = useState(emailParam);
  const [step, setStep] = useState<"send" | "verify">("send");
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [countdown, setCountdown] = useState(0);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleSendCode = async () => {
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || tr("Erro ao enviar código", "Failed to send code"));
        return;
      }

      setStep("verify");
      setCountdown(60);
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    } catch {
      setError(tr("Erro ao enviar código. Tente novamente.", "Failed to send code. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const handleCodeChange = (index: number, value: string) => {
    if (value.length > 1) {
      const digits = value.replace(/\D/g, "").slice(0, 6).split("");
      const newCode = [...code];
      digits.forEach((d, i) => {
        if (index + i < 6) newCode[index + i] = d;
      });
      setCode(newCode);
      const nextIndex = Math.min(index + digits.length, 5);
      inputRefs.current[nextIndex]?.focus();
      return;
    }

    const digit = value.replace(/\D/g, "");
    const newCode = [...code];
    newCode[index] = digit;
    setCode(newCode);

    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleCodeKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyCode = async () => {
    const fullCode = code.join("");
    if (fullCode.length !== 6) {
      setError(tr("Digite o código completo de 6 dígitos", "Enter the full 6-digit code"));
      return;
    }

    setError("");
    setLoading(true);

    try {
      const result = await signIn("email-code", {
        email,
        code: fullCode,
        redirect: false,
      });

      if (result?.error) {
        setError(
          result.code === "rate_limited"
            ? tr("Muitas tentativas. Aguarde alguns minutos.", "Too many attempts. Please wait a few minutes.")
            : tr("Código inválido ou expirado", "Invalid or expired code")
        );
        setCode(["", "", "", "", "", ""]);
        inputRefs.current[0]?.focus();
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch {
      setError(tr("Erro ao verificar código. Tente novamente.", "Failed to verify code. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const fullCode = code.join("");

  useEffect(() => {
    if (fullCode.length === 6 && step === "verify") {
      handleVerifyCode();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullCode]);

  return (
    <>
      <AuthTitle
        title={step === "send" ? tr("Acessar sua conta", "Sign in to your account") : tr("Digite o código", "Enter the code")}
        lede={
          step === "send" ? (
            tr("Enviaremos um código de acesso para o seu e-mail", "We'll send an access code to your email")
          ) : (
            <>
              {tr("Enviamos um código de 6 dígitos para", "We sent a 6-digit code to")} <b>{email}</b>
            </>
          )
        }
      />

      {step === "send" ? (
        <>
          <AuthField label="Email" htmlFor="invite-email">
            <div className="a-input lg" data-readonly="true">
              <Mail size={16} className="shrink-0 text-[var(--muted-ink)]" aria-hidden="true" />
              <input id="invite-email" type="email" value={email} readOnly />
            </div>
          </AuthField>

          {error && <AuthAlert>{error}</AuthAlert>}

          <Button onClick={handleSendCode} size="lg" className="w-full" disabled={loading || !email}>
            {loading ? (
              <>
                <Loader2 className="animate-spin" />
                {tr("Enviando...", "Sending...")}
              </>
            ) : (
              tr("Enviar código de acesso", "Send access code")
            )}
          </Button>
        </>
      ) : (
        <>
          <div className={s.code}>
            {code.map((digit, i) => (
              <input
                key={i}
                ref={(el) => { inputRefs.current[i] = el; }}
                type="text"
                inputMode="numeric"
                autoComplete={i === 0 ? "one-time-code" : "off"}
                aria-label={tr(`Dígito ${i + 1} de 6`, `Digit ${i + 1} of 6`)}
                maxLength={6}
                value={digit}
                onChange={(e) => handleCodeChange(i, e.target.value)}
                onKeyDown={(e) => handleCodeKeyDown(i, e)}
                disabled={loading}
              />
            ))}
          </div>

          {error && <AuthAlert>{error}</AuthAlert>}

          <Button onClick={handleVerifyCode} size="lg" className="w-full" disabled={loading || fullCode.length !== 6}>
            {loading ? (
              <>
                <Loader2 className="animate-spin" />
                {tr("Verificando...", "Verifying...")}
              </>
            ) : (
              tr("Verificar código", "Verify code")
            )}
          </Button>

          <div className={s.between}>
            <button
              type="button"
              onClick={() => {
                setStep("send");
                setCode(["", "", "", "", "", ""]);
                setError("");
              }}
              className={s.back}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              {tr("Voltar", "Back")}
            </button>

            <button type="button" onClick={handleSendCode} disabled={countdown > 0 || loading} className={s.textBtn}>
              {countdown > 0 ? tr(`Reenviar em ${countdown}s`, `Resend in ${countdown}s`) : tr("Reenviar código", "Resend code")}
            </button>
          </div>
        </>
      )}
    </>
  );
}

export default function InvitePage() {
  return (
    <Suspense fallback={null}>
      <InviteForm />
    </Suspense>
  );
}
