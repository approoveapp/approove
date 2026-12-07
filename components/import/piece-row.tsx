import type { ReactNode } from "react";
import { ChannelGlyph } from "@/components/v2/channel";
import { importFormatLabel, type ImportFormat } from "@/lib/import/proposal";
import type { AppLocale } from "@/lib/locale";
import { FORMAT_ICONS, OTHER_FORMAT_ICON, timeLabel, weekdayShort } from "./format-style";
import s from "./import.module.css";

export function FormatIcon({ format, size = 15 }: { format: string; size?: number }) {
  const Icon = FORMAT_ICONS[format] ?? OTHER_FORMAT_ICON;
  return <Icon size={size} aria-hidden="true" />;
}

export function FormatTag({ format, locale }: { format: string; locale: AppLocale }) {
  return (
    <span className={s.fmt}>
      <FormatIcon format={format} size={13} />
      {importFormatLabel(format as ImportFormat, locale)}
    </span>
  );
}

/** One line per piece: day, title, formats and where it goes. Shared by reading and review. */
export function PieceRow({
  date,
  title,
  flag,
  formats,
  slots,
  locale,
  children,
}: {
  date: string;
  title: string;
  flag?: ReactNode;
  formats: string[];
  /** Channel and time (HH:MM, or null when unknown) of each post of the piece. */
  slots: { channel: string; time: string | null }[];
  locale: AppLocale;
  children?: ReactNode;
}) {
  // Channels that go out at the same time share one time label.
  const groups = new Map<string, string[]>();
  for (const slot of slots) groups.set(slot.time ?? "", [...(groups.get(slot.time ?? "") ?? []), slot.channel]);

  return (
    <div className={s.frow}>
      <span className={s.dblk}>
        <b>{date.slice(8, 10)}</b>
        <small>{weekdayShort(date, locale)}</small>
      </span>
      <div className={s.ftitle}>
        <p title={title}>{title}</p>
        {flag}
      </div>
      <span className={s.tags}>
        {formats.map((format) => (
          <FormatTag key={format} format={format} locale={locale} />
        ))}
      </span>
      <span className={s.chts}>
        {[...groups.entries()].map(([time, channels]) => (
          <span key={time} className={s.cht}>
            <span className="a-ch-set">
              {channels.map((channel, index) => (
                <ChannelGlyph key={`${channel}-${index}`} channel={channel} size={18} />
              ))}
            </span>
            {time && timeLabel(time, locale)}
          </span>
        ))}
      </span>
      {children}
    </div>
  );
}
