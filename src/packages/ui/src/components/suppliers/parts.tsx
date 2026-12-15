"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { type ModeFilter, type Supplier, type SupplierMode, initials } from "../../lib/suppliers";

/** Couleurs des deux fonctionnements (fiche validée) : achat ferme en turquoise, dépôt-vente en ambre */
export const MODE_BAR: Record<SupplierMode, string> = { purchase: "bg-teal", consignment: "bg-amber" };
const MODE_PILL: Record<SupplierMode, string> = { purchase: "bg-teal-l text-teal", consignment: "bg-amber-l text-amber-strong" };

export function TypePill({ mode }: { mode: SupplierMode }) {
  const t = useTranslations("ui.suppliers.mode");
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] leading-4 font-semibold whitespace-nowrap ${MODE_PILL[mode]}`}>{t(mode)}</span>;
}

export function Initials({ supplier, size = "sm" }: { supplier: Pick<Supplier, "name" | "mode">; size?: "sm" | "lg" }) {
  const box = size === "lg" ? "size-16 text-xl" : "size-9 text-xs";
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full font-bold ${box} ${MODE_PILL[supplier.mode]}`}>
      {initials(supplier.name) || "?"}
    </span>
  );
}

/** Étiquette « exemple » : la valeur s'allumera avec les ventes et les achats (lots 3 et 4) */
export function ExampleTag() {
  const t = useTranslations("ui.suppliers");
  return (
    <em title={t("exampleHint")} className="ml-1 rounded bg-muted px-1 py-px text-[10px] font-semibold tracking-wide text-muted-foreground uppercase not-italic">
      {t("example")}
    </em>
  );
}

/** Filtre Tous / Achat ferme / Dépôt-vente */
export function ModeSwitch({ value, onChange }: { value: ModeFilter; onChange: (m: ModeFilter) => void }) {
  const t = useTranslations("ui.suppliers");
  const opts: ModeFilter[] = ["all", "purchase", "consignment"];
  return (
    <div role="group" aria-label={t("typeFilter")} className="inline-flex rounded-lg border bg-card p-0.5">
      {opts.map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={value === m}
          onClick={() => onChange(m)}
          className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          {m === "all" ? t("all") : t(`mode.${m}`)}
        </button>
      ))}
    </div>
  );
}

export function Kpi({ label, value, hint, example, testId }: { label: string; value: ReactNode; hint?: ReactNode; example?: boolean; testId?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border bg-card p-3.5 shadow-card" data-kpi={label} data-testid={testId}>
      <span className="text-sm text-muted-foreground">
        {label}
        {example && <ExampleTag />}
      </span>
      <b className="truncate text-2xl leading-tight font-bold tabular-nums">{value}</b>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
}

export function Card({ title, subtitle, children, className = "", testId }: { title?: ReactNode; subtitle?: ReactNode; children: ReactNode; className?: string; testId?: string }) {
  return (
    <section className={`flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-4 shadow-card ${className}`} data-testid={testId}>
      {title && <h3 className="text-base font-semibold">{title}</h3>}
      {subtitle && <p className="-mt-1.5 text-sm text-muted-foreground">{subtitle}</p>}
      {children}
    </section>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm text-muted-foreground">{children}</p>;
}

/** Montants courts des graphiques et des cartes : 1,2 M ; 450 k */
export function compact(v: number, locale = "fr-FR"): string {
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toLocaleString(locale, { maximumFractionDigits: 1 })} M`;
  if (Math.abs(v) >= 1e3) return `${Math.round(v / 1e3)} k`;
  return String(Math.round(v));
}
