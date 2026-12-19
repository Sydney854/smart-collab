"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useSegmentColors } from "../../hooks/use-segment-colors";
import { type Customer, type Segment, type SegmentColor, initials } from "../../lib/customers";
import type { ColorToken } from "../../tokens";
import { useIsoDate } from "../../lib/dates";

/** Classes et jeton de chaque couleur d'étiquette (pastille, barre, graphiques) ; jamais de couleur en dur */
export const COLOR_STYLE: Record<SegmentColor, { pill: string; bar: string; token: ColorToken }> = {
  purple: { pill: "bg-purple-l text-purple", bar: "bg-purple", token: "purple" },
  teal: { pill: "bg-teal-l text-teal", bar: "bg-teal", token: "teal" },
  blue: { pill: "bg-blue-l text-blue", bar: "bg-blue", token: "blue" },
  pink: { pill: "bg-pink-l text-pink-strong", bar: "bg-pink", token: "pink" },
  green: { pill: "bg-green-l text-green-strong", bar: "bg-green", token: "green" },
  amber: { pill: "bg-amber-l text-amber-strong", bar: "bg-amber", token: "amber" },
  orange: { pill: "bg-orange-l text-orange-strong", bar: "bg-orange", token: "orange" },
  red: { pill: "bg-red-l text-red-strong", bar: "bg-red", token: "red" },
  grey: { pill: "bg-muted text-ink-2", bar: "bg-faint", token: "faint" },
};

/** Style d'un segment selon les couleurs choisies (par défaut : celles de la maquette) */
export function useSegmentStyle() {
  const { colors } = useSegmentColors();
  return (s: Segment) => COLOR_STYLE[colors[s]];
}

export function SegmentPill({ segment }: { segment: Segment }) {
  const t = useTranslations("ui.customers.segment");
  const style = useSegmentStyle();
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] leading-4 font-semibold whitespace-nowrap ${style(segment).pill}`}>{t(segment)}</span>;
}

export function Avatar({ customer, segment, size = "sm" }: { customer: Pick<Customer, "name">; segment: Segment; size?: "sm" | "lg" }) {
  const box = size === "lg" ? "size-16 text-xl" : "size-9 text-xs";
  const style = useSegmentStyle();
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full font-bold ${box} ${style(segment).pill}`}>
      {initials(customer.name) || "?"}
    </span>
  );
}

/** Score sur 100 : barre courte et valeur */
export function ScoreBar({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={`${value} / 100`}>
      <span className="h-1.5 w-12 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-teal" style={{ width: `${value}%` }} />
      </span>
      <b className="tabular-nums">{value}</b>
    </span>
  );
}

/** Dernier achat : date et nombre de jours (ambre au-delà de 60 jours) ; « jamais » pour un prospect */
export function LastPurchase({ days, today, limit }: { days: number | null; today: string; limit: number }) {
  const t = useTranslations("ui.customers");
  const dmy = useIsoDate();
  if (days === null) return <span className="text-muted-foreground">{t("never")}</span>;
  const date = new Date(Date.parse(`${today}T12:00:00Z`) - days * 864e5).toISOString().slice(0, 10);
  return (
    <span className="whitespace-nowrap">
      {dmy(date)} <span className={`text-xs ${days > limit ? "font-semibold text-amber-strong" : "text-muted-foreground"}`}>{t("daysShort", { n: days })}</span>
    </span>
  );
}

/** Étiquette « exemple » : la valeur s'allumera avec les ventes (lot 3) */
export function ExampleTag() {
  const t = useTranslations("ui.customers");
  return (
    <em title={t("exampleHint")} className="ml-1 rounded bg-muted px-1 py-px text-[10px] font-semibold tracking-wide text-muted-foreground uppercase not-italic">
      {t("example")}
    </em>
  );
}

export function Kpi({ label, value, hint, example, testId }: { label: string; value: ReactNode; hint?: ReactNode; example?: boolean; testId?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border bg-card p-3.5 shadow-card" data-kpi={label} data-testid={testId}>
      <span className="text-sm text-muted-foreground">
        {label}
        {example && <ExampleTag />}
      </span>
      <b className="text-xl leading-tight font-bold tabular-nums [overflow-wrap:anywhere] sm:text-2xl">{value}</b>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
}

/** Tuile à bord coloré (Habitudes, Portefeuille) */
export function Tile({ label, value, tone }: { label: string; value: ReactNode; tone: string }) {
  return (
    <div className={`flex min-w-0 flex-col gap-0.5 rounded-lg border-l-4 bg-muted/50 px-3 py-2 ${tone}`}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <b className="truncate text-lg tabular-nums">{value}</b>
    </div>
  );
}

/** Ligne libellé / valeur */
export function Line({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 border-t py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <b className="text-right tabular-nums">{value}</b>
    </div>
  );
}

/** Clavier sur une ligne cliquable : Entrée ou Espace l'ouvre */
export const rowKey = (go: () => void) => (e: React.KeyboardEvent) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    go();
  }
};
