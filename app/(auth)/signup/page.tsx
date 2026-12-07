"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTr } from "@/components/v2/use-tr";
import { googleAuthErrorMessage } from "@/lib/google-auth";
import {
  AuthAlert,
  AuthField,
  AuthInput,
  AuthTitle,
  GoogleButton,
  OrDivider,
  PasswordInput,
  PasswordMeter,
  SubmitButton,
} from "@/components/account/auth-ui";
import s from "@/components/account/account.module.css";

export default function SignupPage() {
  const { tr } = useTr();
  const router = useRouter();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    organizationName: "",
  });
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || tr("Erro ao criar conta", "Unable to create account"));
        return;
      }

      const result = await signIn("credentials", {
        email: formData.email,
        password: formData.password,
        redirect: false,
      });

      if (result?.error) {
        router.push("/login");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError(tr("Erro ao criar conta. Tente novamente.", "Unable to create account. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setError("");
    try {
      const result = await signIn("google", {
        callbackUrl: "/dashboard",
        redirect: false,
      });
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

  return (
    <>
      <AuthTitle title={tr("Crie sua conta", "Create your account")} lede={tr("15 dias grátis. Sem cartão.", "15 days free. No card.")} />

      {error && <AuthAlert>{error}</AuthAlert>}

      <GoogleButton loading={googleLoading} disabled={loading} onClick={handleGoogleSignIn} />
      <OrDivider>{tr("ou com e-mail", "or with email")}</OrDivider>

      <form onSubmit={handleSubmit}>
        <AuthField label={tr("Seu nome", "Your name")} htmlFor="name">
          <AuthInput id="name" name="name" type="text" autoComplete="name" value={formData.name} onChange={handleChange} required disabled={loading} />
        </AuthField>

        <AuthField label={tr("Nome do seu negócio", "Your business name")} htmlFor="organizationName">
          <AuthInput
            id="organizationName"
            name="organizationName"
            type="text"
            autoComplete="organization"
            placeholder={tr("Ex.: Ana Lima Social ou Agência Pixel", "e.g. Jane Doe Social or Pixel Studio")}
            value={formData.organizationName}
            onChange={handleChange}
            required
            disabled={loading}
          />
        </AuthField>

        <AuthField label={tr("E-mail de trabalho", "Work email")} htmlFor="email">
          <AuthInput id="email" name="email" type="email" autoComplete="email" value={formData.email} onChange={handleChange} required disabled={loading} />
        </AuthField>

        <AuthField label={tr("Senha", "Password")} htmlFor="password">
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            placeholder={tr("Mínimo 8 caracteres", "At least 8 characters")}
            value={formData.password}
            onChange={handleChange}
            required
            minLength={8}
            disabled={loading}
          />
          <PasswordMeter value={formData.password} />
        </AuthField>

        <SubmitButton loading={loading} disabled={googleLoading} loadingLabel={tr("Criando conta...", "Creating account...")}>
          {tr("Criar conta", "Create account")}
          <ArrowRight />
        </SubmitButton>
      </form>

      <p className={s.switch}>
        {tr("Já tem conta?", "Already have an account?")}{" "}
        <Link href="/login" className="a-link">
          {tr("Entrar", "Log in")}
        </Link>
      </p>
    </>
  );
}
