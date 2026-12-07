import { Clapperboard, FileText, GalleryHorizontal, Shapes, Smartphone, Square, Video, type LucideIcon } from "lucide-react";
import { isBrazilianLocale, type AppLocale } from "@/lib/locale";

/** One icon per format, the same on the reading screen, the review list and its summary. */
export const FORMAT_ICONS: Record<string, LucideIcon> = {
  feed: Square,
  carousel: GalleryHorizontal,
  reels: Clapperboard,
  stories: Smartphone,
  video: Video,
  article: FileText,
};

export const OTHER_FORMAT_ICON: LucideIcon = Shapes;

/** "10h" / "10h30" in Portuguese, "10:00" in English. */
export function timeLabel(time: string, locale: AppLocale) {
  if (!/^\d{2}:\d{2}$/.test(time)) return time;
  if (!isBrazilianLocale(locale)) return time;
  const [hours, minutes] = time.split(":");
  return `${Number(hours)}h${minutes === "00" ? "" : minutes}`;
}

export function monthLabel(monthKey: string, locale: AppLocale, withYear = false) {
  const label = new Date(`${monthKey}-15T12:00:00Z`).toLocaleDateString(locale, {
    month: "long",
    ...(withYear && { year: "numeric" }),
    timeZone: "UTC",
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function weekdayShort(date: string, locale: AppLocale) {
  return new Date(`${date}T12:00:00Z`)
    .toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" })
    .replace(".", "")
    .toLowerCase();
}

export function weekdayInitials(locale: AppLocale) {
  return isBrazilianLocale(locale) ? ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"] : ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
}
