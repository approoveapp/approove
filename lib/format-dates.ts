import type { AppLocale } from "@/lib/locale";

/** Datas curtas do painel, sem os pontos e os "de" que o Intl põe em pt-BR. */

const clean = (value: string) => value.replace(/\./g, "");

const cache = new Map<string, Intl.DateTimeFormat>();
function fmt(locale: AppLocale, options: Intl.DateTimeFormatOptions) {
  const key = locale + JSON.stringify(options);
  let format = cache.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(locale, options);
    cache.set(key, format);
  }
  return format;
}

const toDate = (value: Date | string) => (typeof value === "string" ? new Date(value) : value);

/** "qua, 9 dez" / "Wed, Dec 9" */
export function shortDate(value: Date | string, locale: AppLocale) {
  const date = toDate(value);
  const weekday = clean(fmt(locale, { weekday: "short" }).format(date));
  const month = clean(fmt(locale, { month: "short" }).format(date));
  return locale === "pt-BR" ? `${weekday}, ${date.getDate()} ${month}` : `${weekday}, ${month} ${date.getDate()}`;
}

/** "9 dez" / "Dec 9" */
export function dayMonth(value: Date | string, locale: AppLocale) {
  const date = toDate(value);
  const month = clean(fmt(locale, { month: "short" }).format(date));
  return locale === "pt-BR" ? `${date.getDate()} ${month}` : `${month} ${date.getDate()}`;
}

/** "11:00" */
export function clockTime(value: Date | string, locale: AppLocale) {
  return fmt(locale, { hour: "2-digit", minute: "2-digit" }).format(toDate(value));
}

/** "qua, 9 dez · 11:00" */
export function shortDateTime(value: Date | string, locale: AppLocale) {
  return `${shortDate(value, locale)} · ${clockTime(value, locale)}`;
}

/** "Dezembro de 2026" / "December 2026" */
export function monthTitle(value: Date | string, locale: AppLocale) {
  const text = fmt(locale, { month: "long", year: "numeric" }).format(toDate(value));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "quarta-feira, 9 de dezembro" */
export function longDate(value: Date | string, locale: AppLocale) {
  return fmt(locale, { weekday: "long", day: "numeric", month: "long" }).format(toDate(value));
}

/** "há 2 h", "ontem", "há 4 dias" */
export function timeAgo(value: Date | string, locale: AppLocale, now = new Date()) {
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" });
  const minutes = Math.round((toDate(value).getTime() - now.getTime()) / 60000);
  if (Math.abs(minutes) < 60) return relative.format(Math.min(-1, minutes), "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  return relative.format(Math.round(hours / 24), "day");
}

/** Chave AAAA-MM-DD no fuso de quem vê. */
export function dateKey(value: Date | string) {
  const date = toDate(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
