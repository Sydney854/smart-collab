"use client";

import { type Locale, format as formatDate } from "date-fns";
import { enUS, fr } from "date-fns/locale";
import { useLocale } from "next-intl";

const LOCALES: Record<string, Locale> = { fr, en: enUS };

/** Langue date-fns correspondant à la langue de l'interface (fr par défaut). */
export function useDateLocale(): Locale {
  return LOCALES[useLocale()] ?? fr;
}

/**
 * Ordre jour / mois selon la langue (décision du 30/11/2026) : en anglais, « dd/MM/yyyy » s'affiche « MM/dd/yyyy ».
 * Les écrans écrivent toujours le motif français ; seul l'affichage change.
 */
export function localizePattern(pattern: string, lang: string): string {
  return lang === "en" ? pattern.replace(/dd\/MM/g, "MM/dd") : pattern;
}

/** Formatage de date dans la langue de l'interface. Ex. : useFormatDate()(date, "MMM yyyy"). */
export function useFormatDate() {
  const locale = useDateLocale();
  const lang = useLocale();
  return (date: Date, pattern: string) => formatDate(date, localizePattern(pattern, lang), { locale });
}
