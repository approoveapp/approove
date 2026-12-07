"use client";

import { useCallback } from "react";
import { useLocale } from "@/components/locale-provider";
import { localizedText } from "@/lib/locale";

/** `tr("português", "english")` estável entre renders, mais o locale atual. */
export function useTr() {
  const locale = useLocale();
  const tr = useCallback((pt: string, en: string) => localizedText(locale, pt, en), [locale]);
  return { tr, locale };
}
