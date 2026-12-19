"use client";

import { format } from "date-fns";
import { FootprintsIcon, GemIcon, LampIcon, MapPinIcon, NotebookPenIcon, ShirtIcon, ShoppingBagIcon, SparklesIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, createContext, useContext } from "react";
import { formatMoney } from "../../format";
import type { AbcClass, Product, Rotation } from "../../lib/products";
import { useIsoDate } from "../../lib/dates";
import { DateInput, DateRangePicker, type RangeValue, firstRangeYear, presetRange } from "../DateRangePicker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";

/** Nature des données affichées : démonstration (noms « fictif ») ou vraies données ; coût masqué quand le droit manque */
export const ProductsDataContext = createContext<{ demo: boolean; costHidden: boolean }>({ demo: true, costHidden: false });
export const useProductsData = () => useContext(ProductsDataContext);

/** Devise affichée dans la démonstration (maquette validée : FCFA) */
export const CURRENCY = "FCFA";
export const money = (n: number) => formatMoney(Math.round(n), CURRENCY);
/** Quantités groupées par milliers, comme les montants (même convention dans toute l'application) */
export const units = (n: number) => formatMoney(n, "").trim();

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

/** Période des produits : la même que le calendrier global (raccourci, puis Du / Au) */
export type ProductPeriod = RangeValue;
/** Bornes de la période au format AAAA-MM-JJ (pour comparer aux dates des mouvements) */
export const periodIso = (p: ProductPeriod) => ({ from: format(p.from, "yyyy-MM-dd"), to: format(p.to, "yyyy-MM-dd") });
export const defaultPeriod = (): ProductPeriod => ({ preset: "thisYear", ...presetRange("thisYear") });

/**
 * Barre de période et de site (Vue d'ensemble, Historique de la fiche), modèle Smart Collab (8e tour) :
 * Raccourci, puis Du / Au avec le calendrier Smart Collab ; le site à droite (seulement en multi-sites).
 */
export function PeriodSiteBar({
  period,
  onPeriod,
  sites,
  site,
  onSite,
  compact,
}: {
  period: ProductPeriod;
  onPeriod: (p: ProductPeriod) => void;
  sites: string[];
  site: number;
  onSite: (site: number) => void;
  compact?: boolean;
}) {
  const t = useTranslations("ui.products");
  const dmy = useIsoDate();
  return (
    <div role="group" aria-label={t("periodBar")} className={`flex flex-wrap items-end gap-3 rounded-xl border bg-card ${compact ? "p-2" : "p-3 shadow-card"}`}>
      {compact ? (
        <div className="flex flex-col gap-1">
          <DateRangePicker value={period} onChange={onPeriod} />
          {/* Historique : limite de la période écrite sous le choix (D2 du 13/12/2026) */}
          <span className="text-xs text-muted-foreground" data-testid="period-limit">
            {t("periodLimit", { date: dmy(`${firstRangeYear()}-01-01`) })}
          </span>
        </div>
      ) : (
        <DateRangePicker value={period} onChange={onPeriod} />
      )}
      <span className="hidden flex-1 sm:block" />
      <SiteSelect sites={sites} value={site} onChange={onSite} label />
    </div>
  );
}

/**
 * Champ de date des formulaires (péremption, date d'étiquetage, promotion) : calendrier Smart Collab,
 * jj/mm/aaaa. Valeur au format AAAA-MM-JJ, vide si aucune date. `future` : dates à venir permises.
 */
export function DateField(props: { value: string; onChange: (iso: string) => void; label: string; disabled?: boolean; min?: string; max?: string; future?: boolean; className?: string; testId?: string }) {
  return <DateInput {...props} />;
}
