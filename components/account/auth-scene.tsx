import { Check, History, Link2 } from "lucide-react";
import { UserAvatar } from "@/components/v2/avatars";
import { localizedText, type AppLocale } from "@/lib/locale";
import s from "./account.module.css";

const ICE: Array<[number, number, number]> = [
  [-0.32, -0.2, 14],
  [0.22, -0.34, -18],
  [0.12, 0.3, 30],
  [-0.38, 0.32, -8],
];

/** Arte de exemplo (marca fictícia), desenhada em SVG para não depender de foto. */
function SampleArt({ locale }: { locale: AppLocale }) {
  const tr = (pt: string, en: string) => localizedText(locale, pt, en);
  const cx = 282;
  const cy = 372;
  const r = 112;
  return (
    <span className={s.art}>
      <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <circle cx="372" cy="60" r="150" fill="#F58A4E" />
        <circle cx={cx} cy={cy} r={r} fill="#F6E7D0" />
        <circle cx={cx} cy={cy} r={r * 0.84} fill="#B8733A" />
        {ICE.map(([dx, dy, rot], index) => (
          <rect
            key={index}
            x={cx + dx * r - r * 0.17}
            y={cy + dy * r - r * 0.17}
            width={r * 0.34}
            height={r * 0.34}
            rx={r * 0.07}
            fill="#fff"
            opacity="0.42"
            transform={`rotate(${rot} ${cx + dx * r} ${cy + dy * r})`}
          />
        ))}
        <rect
          x={cx + r * 0.3}
          y={cy - r * 1.32}
          width={r * 0.09}
          height={r * 1.25}
          rx={r * 0.045}
          fill="#F6E7D0"
          transform={`rotate(24 ${cx + r * 0.34} ${cy - r * 0.2})`}
        />
        <text x="34" y="58" fontWeight="700" fontSize="13" fill="#2A1B12" letterSpacing="2.6">
          CAFÉ LUMEN
        </text>
        <text x="30" y="150" fontWeight="800" fontSize="78" fill="#F6E7D0" letterSpacing="-3.5">
          <tspan x="30">{tr("menu", "summer")}</tspan>
          <tspan x="30" dy="73">{tr("de verão", "menu")}</tspan>
        </text>
        <text x="34" y="462" fontWeight="700" fontSize="19" fill="#2A1B12" letterSpacing="-0.4">
          {tr("3 bebidas novas →", "3 new drinks →")}
        </text>
      </svg>
    </span>
  );
}

/** Lado direito das telas de conta: a publicação, o pedido do cliente e o registro da aprovação. */
export function AuthScene({ locale }: { locale: AppLocale }) {
  const tr = (pt: string, en: string) => localizedText(locale, pt, en);
  return (
    <aside className={s.right} aria-hidden="true">
      <div className={s.eyebrow}>{tr("Aprovação de conteúdo para agências", "Content approval for agencies")}</div>
      <p className={s.big}>
        {tr("O cliente aprova.", "The client approves.")}
        <em>{tr("Fica registrado.", "It stays on record.")}</em>
      </p>
      <div className={s.scene}>
        <div className={s.postc}>
          <SampleArt locale={locale} />
          <span className={s.pin}>1</span>
        </div>
        <div className={s.note}>
          <b>
            <UserAvatar name="João Prado" size={18} />
            João Prado
          </b>
          {tr("Dá para clarear a foto do copo?", "Can you brighten the glass?")}
        </div>
        <div className={s.okc}>
          <span className={s.stamp}>
            <Check size={13} strokeWidth={3} />
            {tr("Aprovado", "Approved")}
          </span>
          <div className={s.okTitle}>{tr("Menu de verão", "Summer menu")}</div>
          <div className={s.okWho}>
            <UserAvatar name="João Prado" size={20} />
            João Prado
          </div>
          <div className={s.okLine}>
            <span>{tr("9 dez · 14:32", "Dec 9 · 2:32 PM")}</span>
            <b>{tr("arte v3 · legenda v2", "creative v3 · caption v2")}</b>
          </div>
        </div>
      </div>
      <div className={s.trust}>
        <span>
          <Link2 size={15} />
          {tr("Cliente revisa por link, sem criar conta", "Clients review by link, no account needed")}
        </span>
        <span>
          <History size={15} />
          {tr("Cada versão fica guardada", "Every version is kept")}
        </span>
      </div>
    </aside>
  );
}
