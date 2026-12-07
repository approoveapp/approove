"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CreditCard,
  Ellipsis,
  FolderOpen,
  Hash,
  Mail,
  MessageCircle,
  Store,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/v2/wordmark";
import { useTr } from "@/components/v2/use-tr";
import s from "./onboarding.module.css";
import { trackEvent } from "@/lib/analytics";

type Role = "freelancer" | "agency" | "in_house";
type ClientRange = "1-2" | "3-5" | "6-15" | "16+";
type Channel = "whatsapp" | "email" | "slack" | "drive" | "other";
type Tone = "amber" | "blue" | "green" | "purple" | "coral";

const toneStyle = (tone: Tone) => ({ background: `var(--${tone}-soft)`, color: `var(--${tone}-ink)` });

const PLAN_FOR_RANGE: Record<ClientRange, string> = {
  "1-2": "Solo",
  "3-5": "Starter",
  "6-15": "Pro",
  "16+": "Studio",
};

/**
 * Three quick questions instead of a feature tour. The answers shape the next
 * screen (plan suggestion) and tell us who signs up and where approvals happen today.
 */
export default function OnboardingPage() {
  const { tr } = useTr();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [role, setRole] = useState<Role | null>(null);
  const [clientRange, setClientRange] = useState<ClientRange | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [saving, setSaving] = useState(false);

  const roles: { value: Role; label: string; hint: string; icon: LucideIcon; tone: Tone }[] = [
    { value: "freelancer", label: tr("Sou social media freelancer", "I'm a freelance social media manager"), hint: tr("Cuido dos clientes por conta própria", "I handle clients on my own"), icon: UserRound, tone: "amber" },
    { value: "agency", label: tr("Tenho uma agência", "I run an agency"), hint: tr("Um time atendendo várias marcas", "A team serving several brands"), icon: UsersRound, tone: "blue" },
    { value: "in_house", label: tr("Sou do marketing interno", "I'm in-house marketing"), hint: tr("Aprovo o conteúdo da minha empresa", "I approve my own company's content"), icon: Building2, tone: "green" },
  ];
  const ranges: ClientRange[] = ["1-2", "3-5", "6-15", "16+"];
  const channelOptions: { value: Channel; label: string; icon: LucideIcon; tone: Tone }[] = [
    { value: "whatsapp", label: "WhatsApp", icon: MessageCircle, tone: "green" },
    { value: "email", label: tr("E-mail", "Email"), icon: Mail, tone: "blue" },
    { value: "slack", label: "Slack", icon: Hash, tone: "purple" },
    { value: "drive", label: tr("Comentários no Drive", "Drive comments"), icon: FolderOpen, tone: "amber" },
    { value: "other", label: tr("Outro", "Other"), icon: Ellipsis, tone: "coral" },
  ];

  const finish = async (answers: boolean) => {
    if (saving) return;
    setSaving(true);
    const profile = answers
      ? { ...(role && { role }), ...(clientRange && { clientRange }), ...(channels.length && { channels }) }
      : {};
    if (answers) trackEvent("onboarding_profile", { role, client_range: clientRange, channels: channels.join(",") });
    try {
      await fetch("/api/user/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
    } catch {
      // Continue even if the API call fails
    }
    router.push(answers ? "/dashboard/clients/new" : "/dashboard");
  };

  const toggleChannel = (value: Channel) =>
    setChannels((current) => (current.includes(value) ? current.filter((c) => c !== value) : [...current, value]));

  const questions = [
    {
      title: tr("Como você trabalha hoje?", "How do you work today?"),
      canNext: role !== null,
      body: (
        <div className={s.answers} role="radiogroup" aria-label={tr("Como você trabalha hoje?", "How do you work today?")}>
          {roles.map((option) => (
            <button key={option.value} type="button" role="radio" aria-checked={role === option.value} className={s.opt} onClick={() => setRole(option.value)}>
              <span className={s.ic} style={toneStyle(option.tone)}>
                <option.icon size={22} aria-hidden="true" />
              </span>
              <span className={s.optText}>
                <b>{option.label}</b>
                <span>{option.hint}</span>
              </span>
              <span className={s.radio} aria-hidden="true" />
            </button>
          ))}
        </div>
      ),
    },
    {
      title: role === "in_house"
        ? tr("Quantas marcas ou contas você aprova?", "How many brands or accounts do you approve?")
        : tr("Quantos clientes você atende hoje?", "How many clients do you manage today?"),
      canNext: clientRange !== null,
      body: (
        <div className={s.grid2} role="radiogroup">
          {ranges.map((range) => (
            <button key={range} type="button" role="radio" aria-checked={clientRange === range} className={`${s.opt} ${s.range}`} onClick={() => setClientRange(range)}>
              <b>{range}</b>
              <span>{role === "in_house" ? tr("marcas", "brands") : tr("clientes", "clients")}</span>
              <span className={s.radio} aria-hidden="true" />
            </button>
          ))}
        </div>
      ),
    },
    {
      title: tr("Onde seus clientes aprovam conteúdo hoje?", "Where do your clients approve content today?"),
      hint: tr("Marque todos que valem.", "Pick all that apply."),
      canNext: channels.length > 0,
      body: (
        <div className={s.answers}>
          {channelOptions.map((option) => {
            const selected = channels.includes(option.value);
            return (
              <button key={option.value} type="button" aria-pressed={selected} className={`${s.opt} ${s.slim}`} onClick={() => toggleChannel(option.value)}>
                <span className={`${s.ic} ${s.sm}`} style={toneStyle(option.tone)}>
                  <option.icon size={19} aria-hidden="true" />
                </span>
                <span className={s.optText}>
                  <b>{option.label}</b>
                </span>
                <span className={s.box} aria-hidden="true">
                  {selected && <Check size={12} strokeWidth={3.2} />}
                </span>
              </button>
            );
          })}
        </div>
      ),
    },
  ];

  const isSummary = step === questions.length;
  const question = questions[step];
  const suggestedPlan = clientRange ? PLAN_FOR_RANGE[clientRange] : null;

  return (
    <div className={s.ob}>
      <header className={s.top}>
        <Wordmark size={22} />
        {!isSummary && (
          <Button variant="ghost" onClick={() => finish(false)} disabled={saving}>
            {tr("Pular", "Skip")}
          </Button>
        )}
      </header>

      <main className={s.main}>
        <div className={s.intro}>
          <div className={s.steps} aria-hidden="true">
            {questions.map((_, index) => (
              <i key={index} data-on={index <= step} />
            ))}
          </div>
          <div className="a-eyebrow">
            {isSummary ? tr("Teste de 15 dias", "15-day trial") : tr(`${step + 1} de ${questions.length}`, `${step + 1} of ${questions.length}`)}
          </div>
          <h1 className={s.title}>{isSummary ? tr("Tudo pronto.", "You're all set.") : question.title}</h1>
          {isSummary ? (
            <p className={s.hint}>{tr("Seu teste já começou. Sem cartão.", "Your trial has started. No card.")}</p>
          ) : (
            question.hint && <p className={s.hint}>{question.hint}</p>
          )}
        </div>

        <div className={s.answers}>
          {isSummary ? (
            <>
              <div className={s.opt}>
                <span className={s.ic} style={toneStyle("amber")}>
                  <Store size={22} aria-hidden="true" />
                </span>
                <span className={s.optText}>
                  <b>{tr("Comece pelo primeiro cliente", "Begin with your first client")}</b>
                  <span>
                    {tr(
                      "Você adiciona o conteúdo e envia um link para ele aprovar, sem criar conta.",
                      "Add the content and send them one link to approve, no account needed."
                    )}
                  </span>
                </span>
              </div>
              {suggestedPlan && (
                <div className={s.opt}>
                  <span className={s.ic} style={toneStyle("blue")}>
                    <CreditCard size={22} aria-hidden="true" />
                  </span>
                  <span className={s.optText}>
                    <b>{tr(`O plano ${suggestedPlan} deve servir`, `The ${suggestedPlan} plan should fit`)}</b>
                    <span>{tr("Pelo número de clientes, quando o teste acabar.", "Based on your client count, when the trial ends.")}</span>
                  </span>
                </div>
              )}
              <div className={s.actions}>
                <Button variant="ghost" onClick={() => setStep((current) => current - 1)} disabled={saving}>
                  <ArrowLeft />
                  {tr("Voltar", "Back")}
                </Button>
                <Button size="xl" onClick={() => finish(true)} disabled={saving}>
                  {tr("Adicionar meu primeiro cliente", "Add my first client")}
                  <ArrowRight />
                </Button>
              </div>
            </>
          ) : (
            <>
              {question.body}
              <div className={s.actions}>
                {step > 0 && (
                  <Button variant="ghost" onClick={() => setStep((current) => current - 1)}>
                    <ArrowLeft />
                    {tr("Voltar", "Back")}
                  </Button>
                )}
                <Button size="xl" onClick={() => setStep((current) => current + 1)} disabled={!question.canNext}>
                  {tr("Continuar", "Continue")}
                  <ArrowRight />
                </Button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
