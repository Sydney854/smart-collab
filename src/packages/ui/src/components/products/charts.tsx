"use client";

import type { ApexOptions } from "apexcharts";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useMemo } from "react";
import { useScTheme } from "../../context";
import type { AbcClass, Product, Rotation } from "../../lib/products";
import { ABC_CLASSES, ROTATIONS } from "../../lib/products";
import type { ColorToken } from "../../tokens";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

/** Couleurs des parts, dans l'ordre (jetons) */
export const SERIES_TOKENS: ColorToken[] = ["teal", "blue", "amber", "purple", "green", "red", "accent"];
const BAR_CLASSES = ["bg-teal", "bg-blue", "bg-amber", "bg-purple", "bg-green", "bg-red", "bg-primary"];

export type ChartRow = { key: string; label: string; value: number };

/**
 * Anneau cliquable (ApexCharts) : chaque part et chaque étiquette sous l'anneau ouvre le catalogue filtré.
 */
export function RingChart({
  rows,
  total,
  unit,
  onSelect,
  ariaLabel,
  legend,
  chips = true,
  tokens = SERIES_TOKENS,
  bars = BAR_CLASSES,
}: {
  rows: ChartRow[];
  total: string;
  unit: string;
  onSelect: (key: string) => void;
  ariaLabel: string;
  legend?: boolean;
  chips?: boolean;
  /** Couleurs propres à chaque part (jetons pour l'anneau, classes pour la légende) ; par défaut, la suite habituelle */
  tokens?: ColorToken[];
  bars?: string[];
}) {
  const { colors, mode } = useScTheme();
  const options = useMemo<ApexOptions>(
    () => ({
      chart: {
        background: "transparent",
        fontFamily: "inherit",
        animations: { enabled: false },
        events: {
          dataPointSelection: (_e, _c, cfg) => {
            const row = rows[cfg?.dataPointIndex ?? -1];
            if (row) onSelect(row.key);
          },
        },
      },
      theme: { mode },
      labels: rows.map((r) => r.label),
      colors: rows.map((_, i) => colors[tokens[i % tokens.length]]),
      legend: { show: false },
      dataLabels: { enabled: false },
      stroke: { width: 2, colors: [colors.card] },
      states: { active: { filter: { type: "none" } } },
      plotOptions: {
        pie: {
          expandOnClick: false,
          donut: {
            size: "68%",
            labels: { show: true, name: { show: true, color: colors.muted, offsetY: 30 }, value: { show: true, color: colors.ink, fontSize: "18px", fontWeight: 700, offsetY: -20 }, total: { show: true, showAlways: true, label: unit, color: colors.muted, formatter: () => total } },
          },
        },
      },
      tooltip: { theme: mode },
    }),
    [rows, colors, mode, unit, total, onSelect, tokens],
  );
  const sumAll = rows.reduce((a, r) => a + Math.max(0, r.value), 0) || 1;
  const ring = (
    <div className={`w-full cursor-pointer ${legend ? "max-w-[180px] shrink-0" : "max-w-[240px]"}`} role="img" aria-label={ariaLabel}>
      <Chart key={mode} type="donut" height={legend ? 180 : 220} options={options} series={rows.map((r) => Math.max(0, r.value))} />
    </div>
  );
  return (
    <div className={`flex flex-col gap-3 ${legend ? "" : "items-center"}`}>
      {legend ? (
        <div className="flex flex-wrap items-center gap-4">
          {ring}
          <ul className="flex min-w-[10rem] flex-1 flex-col gap-2 text-sm" data-chart-legend>
            {rows.map((r, i) => (
              <li key={r.key}>
                <button type="button" onClick={() => onSelect(r.key)} className="flex w-full items-center gap-2 rounded-md px-1 py-0.5 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                  <span aria-hidden className={`size-2.5 rounded-sm ${bars[i % bars.length]}`} />
                  <span className="min-w-0 flex-1 truncate">{r.label}</span>
                  <b className="tabular-nums">{Math.round((Math.max(0, r.value) / sumAll) * 100)} %</b>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        ring
      )}
      {chips && <div className={`flex flex-wrap gap-2 ${legend ? "" : "justify-center"}`}>
        {rows.map((r, i) => (
          <button key={r.key} type="button" onClick={() => onSelect(r.key)} className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" data-chart-chip={r.key}>
            <span aria-hidden className={`size-2 rounded-full ${bars[i % bars.length]}`} />
            {r.label} ›
          </button>
        ))}
      </div>}
    </div>
  );
}

/** Barres horizontales cliquables (une ligne = un bouton) */
export function HBarChart({ rows, format, onSelect }: { rows: ChartRow[]; format: (v: number) => string; onSelect: (key: string) => void }) {
  const t = useTranslations("ui.products");
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-1.5">
      {rows.map((r, i) => (
        <li key={r.key}>
          <button
            type="button"
            onClick={() => onSelect(r.key)}
            title={t("openFiltered")}
            className="grid w-full grid-cols-[minmax(6rem,9rem)_1fr_auto] items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span className="truncate">{r.label}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-muted">
              <span className={`block h-full rounded-full ${BAR_CLASSES[i % BAR_CLASSES.length]}`} style={{ width: `${(r.value / max) * 100}%` }} />
            </span>
            <span className="text-right tabular-nums text-muted-foreground">{format(r.value)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Croisement rotation × classe ABC (maquette du 8e tour) : intensité de la couleur de sélection selon le nombre ; encadré rouge pour A × Faible */
export function AbcMatrix({
  matrix,
  selected,
  onSelect,
}: {
  matrix: Record<AbcClass, Record<Rotation, Product[]>>;
  selected: [AbcClass, Rotation] | null;
  onSelect: (cell: [AbcClass, Rotation]) => void;
}) {
  const t = useTranslations("ui.products");
  const total = ABC_CLASSES.reduce((a, c) => a + ROTATIONS.reduce((b, r) => b + matrix[c][r].length, 0), 0);
  return (
    <div className="overflow-x-auto">
      <table role="grid" aria-label={t("matrix.title")} className="w-full border-separate border-spacing-0.5 text-sm">
        <thead>
          <tr>
            <th className="w-28" />
            {ROTATIONS.map((r) => (
              <th key={r} role="columnheader" className="py-2 text-center text-xs font-semibold text-muted-foreground">
                {t(`rotation.${r}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ABC_CLASSES.map((a) => (
            <tr key={a} role="row">
              <th role="rowheader" className="px-2 text-left text-xs font-semibold">
                {t("classLabel", { abc: a })}
              </th>
              {ROTATIONS.map((r) => {
                const n = matrix[a][r].length;
                const on = selected?.[0] === a && selected?.[1] === r;
                const alert = a === "A" && r === "slow";
                const pct = on ? 100 : Math.min(60, Math.round((n / Math.max(1, total / 4)) * 60));
                return (
                  <td key={r} role="none" className="p-0">
                    <button
                      type="button"
                      role="gridcell"
                      aria-selected={on}
                      aria-label={t("matrix.cell", { abc: a, rotation: t(`rotation.${r}`), count: n })}
                      data-alert={alert || undefined}
                      onClick={() => onSelect([a, r])}
                      style={{ background: `color-mix(in srgb, var(--color-selection) ${pct}%, var(--color-muted))` }}
                      className={`h-9 w-full rounded-sm text-sm font-bold tabular-nums transition-shadow focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${on ? "text-selection-foreground" : ""} ${alert ? "text-red-strong ring-1 ring-red ring-inset" : ""} ${!on && !alert ? "hover:ring-1 hover:ring-primary/50 hover:ring-inset" : ""}`}
                    >
                      {n}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
