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
export const SERIES_TOKENS: ColorToken[] = ["teal", "blue", "accent", "purple", "green", "red", "amber"];
const BAR_CLASSES = ["bg-teal", "bg-blue", "bg-primary", "bg-purple", "bg-green", "bg-red", "bg-amber"];

export type ChartRow = { key: string; label: string; value: number };

/**
 * Anneau cliquable (ApexCharts) : chaque part et chaque étiquette sous l'anneau ouvre le catalogue filtré.
 */
export function RingChart({ rows, total, unit, onSelect, ariaLabel }: { rows: ChartRow[]; total: string; unit: string; onSelect: (key: string) => void; ariaLabel: string }) {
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
      colors: rows.map((_, i) => colors[SERIES_TOKENS[i % SERIES_TOKENS.length]]),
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
    [rows, colors, mode, unit, total, onSelect],
  );
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="w-full max-w-[240px] cursor-pointer" role="img" aria-label={ariaLabel}>
        <Chart key={mode} type="donut" height={220} options={options} series={rows.map((r) => Math.max(0, r.value))} />
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {rows.map((r, i) => (
          <button key={r.key} type="button" onClick={() => onSelect(r.key)} className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" data-chart-chip={r.key}>
            <span aria-hidden className={`size-2 rounded-full ${BAR_CLASSES[i % BAR_CLASSES.length]}`} />
            {r.label} ›
          </button>
        ))}
      </div>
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

const CELL_TONE: Record<AbcClass, Record<Rotation, string>> = {
  A: { fast: "bg-green-l text-green-strong", medium: "bg-green-l/60 text-green-strong", slow: "bg-amber-l text-amber" },
  B: { fast: "bg-blue-l text-blue", medium: "bg-muted text-ink-2", slow: "bg-amber-l/70 text-amber" },
  C: { fast: "bg-muted text-ink-2", medium: "bg-amber-l/60 text-amber", slow: "bg-red-l text-red-strong" },
};

/** Croisement rotation × classe ABC : une case cliquée montre ses produits */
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
  return (
    <div role="grid" aria-label={t("matrix.title")} className="grid grid-cols-[auto_repeat(3,1fr)] gap-1.5 text-sm">
      <span />
      {ROTATIONS.map((r) => (
        <span key={r} role="columnheader" className="text-center text-xs font-medium text-muted-foreground">
          {t(`rotation.${r}`)}
        </span>
      ))}
      {ABC_CLASSES.map((a) => (
        <div key={a} role="row" className="contents">
          <span role="rowheader" className="flex items-center pr-1 text-xs font-semibold">
            {t("classLabel", { abc: a })}
          </span>
          {ROTATIONS.map((r) => {
            const n = matrix[a][r].length;
            const on = selected?.[0] === a && selected?.[1] === r;
            return (
              <button
                key={r}
                type="button"
                role="gridcell"
                aria-selected={on}
                aria-label={t("matrix.cell", { abc: a, rotation: t(`rotation.${r}`), count: n })}
                onClick={() => onSelect([a, r])}
                className={`h-12 rounded-lg text-lg font-bold tabular-nums transition-shadow focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${CELL_TONE[a][r]} ${on ? "ring-2 ring-primary" : "hover:ring-1 hover:ring-primary/50"}`}
              >
                {n}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
