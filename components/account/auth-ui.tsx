"use client";

import { forwardRef, useState, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, CircleAlert, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTr } from "@/components/v2/use-tr";
import s from "./account.module.css";

export function AuthTitle({ title, lede }: { title: ReactNode; lede?: ReactNode }) {
  return (
    <div>
      <h1 className={s.title}>{title}</h1>
      {lede && <p className={s.lede}>{lede}</p>}
    </div>
  );
}

export function AuthAlert({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="a-banner items-center">
      <CircleAlert size={16} className="shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

export function AuthBack({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={s.back}>
      <ArrowLeft size={14} aria-hidden="true" />
      {children}
    </Link>
  );
}

export function OrDivider({ children }: { children: ReactNode }) {
  return <div className={s.or}>{children}</div>;
}

export function AuthField({
  label,
  htmlFor,
  aside,
  children,
}: {
  label: ReactNode;
  htmlFor: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="a-field">
      <span className="a-label">
        <label htmlFor={htmlFor}>{label}</label>
        {aside}
      </span>
      {children}
    </div>
  );
}

export const AuthInput = forwardRef<HTMLInputElement, ComponentProps<"input">>(function AuthInput({ className, ...props }, ref) {
  return <input ref={ref} className={cn("a-input lg", className)} {...props} />;
});

/** Campo de senha com o botão de mostrar. */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  const { tr } = useTr();
  const [visible, setVisible] = useState(false);
  return (
    <div className={cn("a-input lg", className)}>
      <input type={visible ? "text" : "password"} {...props} />
      <button
        type="button"
        className={s.pwBtn}
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? tr("Esconder senha", "Hide password") : tr("Mostrar senha", "Show password")}
        aria-pressed={visible}
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

/** Quatro barras: tamanho mínimo, tamanho bom, letras e números, símbolo ou maiúscula. */
export function PasswordMeter({ value }: { value: string }) {
  const score =
    Number(value.length >= 8) +
    Number(value.length >= 12) +
    Number(/[a-zA-Z]/.test(value) && /\d/.test(value)) +
    Number(/[^a-zA-Z0-9]/.test(value) || (/[a-z]/.test(value) && /[A-Z]/.test(value)));
  return (
    <div className={s.meter} aria-hidden="true">
      {[0, 1, 2, 3].map((index) => (
        <i key={index} data-on={value.length > 0 && index < Math.max(score, 1)} />
      ))}
    </div>
  );
}

const GOOGLE = (
  <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23 12.27c0-.82-.07-1.6-.2-2.36H12v4.47h6.17a5.28 5.28 0 0 1-2.29 3.46v2.88h3.7C21.75 18.72 23 15.76 23 12.27z" />
    <path fill="#34A853" d="M12 23.5c3.1 0 5.7-1.03 7.59-2.78l-3.7-2.88c-1.03.69-2.34 1.1-3.89 1.1-2.99 0-5.52-2.02-6.43-4.74H1.75v2.97A11.5 11.5 0 0 0 12 23.5z" />
    <path fill="#FBBC05" d="M5.57 14.2a6.9 6.9 0 0 1 0-4.4V6.83H1.75a11.5 11.5 0 0 0 0 10.34z" />
    <path fill="#EA4335" d="M12 5.06c1.69 0 3.2.58 4.39 1.72l3.28-3.28C17.69 1.65 15.1.5 12 .5A11.5 11.5 0 0 0 1.75 6.83L5.57 9.8C6.48 7.08 9.01 5.06 12 5.06z" />
  </svg>
);

export function GoogleButton({ loading, disabled, onClick }: { loading: boolean; disabled?: boolean; onClick: () => void }) {
  const { tr } = useTr();
  return (
    <Button type="button" variant="outline" size="lg" className="w-full gap-2.5" onClick={onClick} disabled={loading || disabled}>
      {loading ? <Loader2 className="animate-spin" /> : GOOGLE}
      {tr("Continuar com Google", "Continue with Google")}
    </Button>
  );
}

export function SubmitButton({ loading, disabled, children, loadingLabel }: { loading: boolean; disabled?: boolean; children: ReactNode; loadingLabel: string }) {
  return (
    <Button type="submit" size="lg" className="mt-1 w-full" disabled={loading || disabled}>
      {loading ? (
        <>
          <Loader2 className="animate-spin" />
          {loadingLabel}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

/** Rodapé do formulário: termos ao criar conta, a marca nas outras telas. */
export function AuthFooter() {
  const { tr } = useTr();
  const pathname = usePathname();
  if (pathname === "/signup") {
    return (
      <p className={s.foot}>
        {tr("Ao criar a conta você aceita os ", "By creating an account you accept the ")}
        <Link href="/termos">{tr("Termos", "Terms")}</Link>
        {tr(" e a ", " and the ")}
        <Link href="/privacidade">{tr("Política de privacidade", "Privacy Policy")}</Link>.
      </p>
    );
  }
  return <span className={s.foot}>© {new Date().getFullYear()} Approove</span>;
}
