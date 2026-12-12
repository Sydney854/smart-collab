"use client";

import { CalendarDaysIcon, FootprintsIcon, GemIcon, LampIcon, MapPinIcon, NotebookPenIcon, ShirtIcon, ShoppingBagIcon, SparklesIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { formatMoney } from "../../format";
import type { AbcClass, Product, Rotation } from "../../lib/products";
import { useDateLocale, useFormatDate } from "../../lib/dates";
import { DateButton } from "../PeriodBar";
import { Button } from "../ui/button";
import { Calendar } from "../ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";

/** Devise affichée dans la démonstration (maquette validée : FCFA) */
export const CURRENCY = "FCFA";
export const money = (n: number) => formatMoney(Math.round(n), CURRENCY);
export const units = (n: number) => new Intl.NumberFormat("fr-FR").format(n).replace(/ /g, " ");

const HUES = ["bg-blue-l text-blue", "bg-green-l text-green-strong", "bg-amber-l text-amber", "bg-purple-l text-purple", "bg-teal-l text-teal", "bg-red-l text-red-strong", "bg-primary/15 text-gold-strong"];
const FAMILY_ICONS: Record<string, ReactNode> = {
  "Prêt-à-porter": <ShirtIcon />,
  Maroquinerie: <ShoppingBagIcon />,
  Bijoux: <GemIcon />,
  Chaussures: <FootprintsIcon />,
  Cosmétique: <SparklesIcon />,
  Décoration: <LampIcon />,
  Papeterie: <NotebookPenIcon />,
};

/** Vignette du produit (démonstration : pas de vraie photo, une illustration teintée par famille) */
export function ProductThumb({ product, size = "md", className = "" }: { product: Product; size?: "sm" | "md" | "lg" | "fill"; className?: string }) {
  const box = { sm: "size-9 rounded-md [&_svg]:size-4", md: "size-14 rounded-lg [&_svg]:size-6", lg: "size-24 rounded-xl [&_svg]:size-10", fill: "size-full [&_svg]:size-12" }[size];
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center ${HUES[product.hue % HUES.length]} ${box} ${className}`}>
      {FAMILY_ICONS[product.family] ?? <ShoppingBagIcon />}
    </span>
  );
}

const ABC_TONE: Record<AbcClass, string> = { A: "bg-green-l text-green-strong", B: "bg-blue-l text-blue", C: "bg-muted text-ink-2" };
const ROT_TONE: Record<Rotation, string> = { fast: "bg-green-l text-green-strong", medium: "bg-amber-l text-amber", slow: "bg-red-l text-red-strong" };

export function Pill({ className, children }: { className: string; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] leading-4 font-semibold whitespace-nowrap ${className}`}>{children}</span>;
}
export function AbcPill({ abc, long }: { abc: AbcClass; long?: boolean }) {
  const t = useTranslations("ui.products");
  return <Pill className={ABC_TONE[abc]}>{long ? t("classLabel", { abc }) : abc}</Pill>;
}
export function RotationPill({ rotation }: { rotation: Rotation }) {
  const t = useTranslations("ui.products.rotation");
  return <Pill className={ROT_TONE[rotation]}>{t(rotation)}</Pill>;
}

/** Choix du site (montré seulement quand l'entreprise a plusieurs sites) ; -1 = tous les sites */
export function SiteSelect({ sites, value, onChange, label }: { sites: string[]; value: number; onChange: (site: number) => void; label?: boolean }) {
  const t = useTranslations("ui.products");
  if (sites.length < 2) return null;
  return (
    <div className="flex items-center gap-2">
      {label && (
        <span className="flex items-center gap-1 text-sm font-medium">
          <MapPinIcon className="size-4 text-muted-foreground" />
          {t("site")}
        </span>
      )}
      <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
        <SelectTrigger size="sm" aria-label={t("site")} className="min-w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="-1">{t("allSites")}</SelectItem>
          {sites.map((s, i) => (
            <SelectItem key={s} value={String(i)}>
              {s}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

const fromIso = (iso: string) => new Date(`${iso}T12:00:00`);
const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const PERIOD_SHORTCUTS = ["today", "week", "month", "year"] as const;
export type PeriodShortcut = (typeof PERIOD_SHORTCUTS)[number];
export type ProductPeriod = { year: number; shortcut: PeriodShortcut | "custom"; from: string; to: string };

/** Dates d'un raccourci, par rapport à « aujourd'hui » (date de la démonstration) */
export function shortcutRange(shortcut: PeriodShortcut, today: string, year: number): { from: string; to: string } {
  const d = new Date(`${today}T12:00:00`);
  const iso = (x: Date) => x.toISOString().slice(0, 10);
  if (shortcut === "year") return { from: `${year}-01-01`, to: year === d.getFullYear() ? today : `${year}-12-31` };
  if (shortcut === "month") return { from: today.slice(0, 8) + "01", to: today };
  if (shortcut === "week") {
    const monday = new Date(d);
    monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return { from: iso(monday), to: today };
  }
  return { from: today, to: today };
}

/**
 * Barre de période et de site (Vue d'ensemble ; version compacte sans raccourci pour l'Historique de la fiche).
 * Période à gauche, site à droite (seulement en multi-sites).
 */
export function PeriodSiteBar({
  period,
  onPeriod,
  sites,
  site,
  onSite,
  compact,
  today,
  years,
}: {
  period: ProductPeriod;
  onPeriod: (p: ProductPeriod) => void;
  sites: string[];
  site: number;
  onSite: (site: number) => void;
  compact?: boolean;
  today: string;
  years: number[];
}) {
  const t = useTranslations("ui.products");
  return (
    <div role="group" aria-label={t("periodBar")} className={`flex flex-wrap items-center gap-2 rounded-xl border bg-card ${compact ? "p-2" : "p-3 shadow-card"}`}>
      <span className="flex items-center gap-1.5 text-sm font-semibold">
        <CalendarDaysIcon className="size-4 text-muted-foreground" />
        {t("period")}
      </span>
      <Select
        value={String(period.year)}
        onValueChange={(v) => {
          const year = Number(v);
          onPeriod({ year, shortcut: "year", ...shortcutRange("year", today, year) });
        }}
      >
        <SelectTrigger size="sm" aria-label={t("year")} className="w-24">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {years.map((y) => (
            <SelectItem key={y} value={String(y)}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {!compact && (
        <Select value={period.shortcut} onValueChange={(v) => v !== "custom" && onPeriod({ ...period, shortcut: v as PeriodShortcut, ...shortcutRange(v as PeriodShortcut, today, period.year) })}>
          <SelectTrigger size="sm" aria-label={t("shortcut")} className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERIOD_SHORTCUTS.map((s) => (
              <SelectItem key={s} value={s}>
                {t(`shortcuts.${s}`)}
              </SelectItem>
            ))}
            <SelectItem value="custom" disabled>
              {t("shortcuts.custom")}
            </SelectItem>
          </SelectContent>
        </Select>
      )}
      <DateButton label={t("from")} value={fromIso(period.from)} disabled={(d) => d > fromIso(period.to)} onSelect={(d) => onPeriod({ ...period, shortcut: "custom", from: toIso(d) })} />
      <DateButton label={t("to")} value={fromIso(period.to)} disabled={(d) => d < fromIso(period.from)} onSelect={(d) => onPeriod({ ...period, shortcut: "custom", to: toIso(d) })} />
      <span className="hidden flex-1 sm:block" />
      <SiteSelect sites={sites} value={site} onChange={onSite} label />
    </div>
  );
}

/**
 * Champ de date des formulaires (péremption, date d'étiquetage, promotion) : bouton date Smart Collab,
 * jj/mm/aaaa en français (décision du 12/12/2026, A2). Valeur au format AAAA-MM-JJ, vide si aucune date.
 */
export function DateField({
  value,
  onChange,
  label,
  disabled,
  min,
  max,
  className = "",
}: {
  value: string;
  onChange: (iso: string) => void;
  label: string;
  disabled?: boolean;
  min?: string;
  max?: string;
  className?: string;
}) {
  const t = useTranslations("ui.products");
  const tp = useTranslations("ui.period");
  const locale = useDateLocale();
  const formatDate = useFormatDate();
  const [open, setOpen] = useState(false);
  const date = value ? fromIso(value) : undefined;
  const text = date ? formatDate(date, "dd/MM/yyyy") : t("datePlaceholder");
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" disabled={disabled} aria-label={tp("dateLabel", { label, date: text })} className={`h-9 justify-start font-normal tabular-nums ${className}`}>
          <CalendarDaysIcon />
          <span className={date ? "" : "text-muted-foreground"}>{text}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={locale}
          selected={date}
          defaultMonth={date}
          disabled={(d) => Boolean((min && toIso(d) < min) || (max && toIso(d) > max))}
          onSelect={(d) => {
            onChange(d ? toIso(d) : "");
            setOpen(false);
          }}
        />
        {value && (
          <div className="border-t p-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="w-full"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              {t("clearDate")}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
