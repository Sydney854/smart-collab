"use client";

import { ArrowDownIcon, ArrowUpIcon, ChevronRightIcon, DownloadIcon, SearchIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  FOCUSES,
  type Focus,
  LOW_MARGIN_RATE,
  type Metric,
  type ModeFilter,
  type PerfSort,
  type Supplier,
  bestOf,
  byMode,
  marginOnCost,
  matchesFocus,
  matchesQuery,
  metricOf,
  nextSort,
  periodDays,
  periodFigures,
  plannedMargin,
  sortSuppliers,
} from "../../lib/suppliers";
import { DateRangePicker, type RangeValue } from "../DateRangePicker";
import { money, units } from "../products/parts";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Card, Kpi, MODE_BAR, ModeSwitch, Note, TypePill, compact } from "./parts";

const FOCUS_TONE: Record<Focus, string> = { consignors: "text-amber-strong", outOfStock: "text-red-strong", lowMargin: "text-amber-strong", noProduct: "text-muted-foreground" };

/**
 * Vue d'ensemble du module Fournisseurs (maquette validée le 14/12/2026) : période, filtre de type,
 * 4 cartes, classement en barres, répartition, comparateur de trois fournisseurs, ligne « À traiter »,
 * tableau de performance triable.
 */
export function SuppliersOverview({
  suppliers,
  period,
  onPeriod,
  periodIso,
  onOpen,
}: {
  suppliers: Supplier[];
  period: RangeValue;
  onPeriod: (p: RangeValue) => void;
  periodIso: { from: string; to: string };
  onOpen: (s: Supplier) => void;
}) {
  const t = useTranslations("ui.suppliers");
  const o = useTranslations("ui.suppliers.overview");
  const [mode, setMode] = useState<ModeFilter>("all");
  const [sort, setSort] = useState<PerfSort>({ key: "stockSale", dir: -1 });
  const [focus, setFocus] = useState<Focus | null>(null);
  const [query, setQuery] = useState("");
  const active = useMemo(() => suppliers.filter((s) => s.active), [suppliers]);
  const [compare, setCompare] = useState<number[]>(() => active.slice(0, 3).map((s) => s.id));
  const pool = useMemo(() => byMode(active, mode), [active, mode]);
  const days = periodDays(periodIso.from, periodIso.to);
  const total = (f: (s: Supplier) => number) => pool.reduce((a, s) => a + f(s), 0);

  const metric: Metric = sort.key === "name" ? "stockSale" : sort.key;
  const rank = sortSuppliers(pool, { key: metric, dir: -1 }).slice(0, 8);
  const max = Math.max(1, ...rank.map((s) => metricOf(s, metric)));
  const fmtMetric = (m: Metric, v: number, short = false) => (m === "stockSale" || m === "stockCost" ? (short ? compact(v) : money(v)) : m === "plannedMargin" || m === "rateOnCost" ? `${v} %` : units(v));
  const salePurchase = active.filter((s) => s.mode === "purchase").reduce((a, s) => a + s.stockSale, 0);
  const saleConsign = active.filter((s) => s.mode === "consignment").reduce((a, s) => a + s.stockSale, 0);
  const pct = (v: number) => Math.round((v / Math.max(1, salePurchase + saleConsign)) * 100);
  const rows = sortSuppliers(
    pool.filter((s) => (!focus || matchesFocus(s, focus)) && matchesQuery(s, query)),
    sort,
  );
  const cmp = compare.map((id) => active.find((s) => s.id === id) ?? active[0]).filter(Boolean);

  const th = (key: PerfSort["key"], label: string, numeric?: boolean) => (
    <th className={`px-2 py-2 font-medium ${numeric ? "text-right" : "text-left"}`} aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
      <button type="button" className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => setSort((cur) => nextSort(cur, key))} data-sort={key}>
        {label}
        {sort.key === key && (sort.dir === 1 ? <ArrowUpIcon className="size-3.5" /> : <ArrowDownIcon className="size-3.5" />)}
      </button>
    </th>
  );

  return (
    <div className="flex flex-col gap-4" data-testid="suppliers-overview">
      <div>
        <h2 className="text-xl font-semibold">{o("title")}</h2>
        <p className="text-sm text-muted-foreground">{o("subtitle", { count: pool.length })}</p>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <DateRangePicker value={period} onChange={onPeriod} />
        <ModeSwitch value={mode} onChange={setMode} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label={o("revenue")} value={compact(total((s) => periodFigures(s, days).revenue))} example />
        <Kpi label={o("margin")} value={compact(total((s) => periodFigures(s, days).margin))} example />
        <Kpi label={o("stockSale")} value={compact(total((s) => s.stockSale))} hint="FCFA" />
        <Kpi label={o("references")} value={units(total((s) => s.refs))} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <Card title={o("ranking", { metric: o(`metric.${metric}`).toLowerCase() })} subtitle={o("rankingHint")} testId="suppliers-ranking">
          <ul className="flex flex-col gap-1">
            {rank.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => onOpen(s)}
                  title={`${s.name} · ${t(`mode.${s.mode}`)} · ${fmtMetric(metric, metricOf(s, metric))}`}
                  className="grid w-full grid-cols-[minmax(7rem,12rem)_1fr_auto] items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className="truncate">
                    {i + 1}. {s.name}
                  </span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-muted">
                    <span className={`block h-full rounded-full ${MODE_BAR[s.mode]}`} style={{ width: `${Math.max(2, (metricOf(s, metric) / max) * 100)}%` }} />
                  </span>
                  <span className="text-right tabular-nums text-muted-foreground">{fmtMetric(metric, metricOf(s, metric), true)}</span>
                </button>
              </li>
            ))}
          </ul>
          <Legend />
        </Card>
        <Card title={o("split")} subtitle={o("splitHint")} testId="suppliers-split">
          <div className="flex h-4 overflow-hidden rounded-full" role="img" aria-label={o("splitAria", { purchase: pct(salePurchase), consignment: pct(saleConsign) })}>
            <span className={MODE_BAR.purchase} style={{ flex: salePurchase }} title={`${t("mode.purchase")} · ${money(salePurchase)}`} />
            <span className={MODE_BAR.consignment} style={{ flex: saleConsign }} title={`${t("mode.consignment")} · ${money(saleConsign)}`} />
          </div>
          <ul className="flex flex-col gap-1 text-sm">
            <li className="flex items-center gap-2">
              <i className={`size-2.5 rounded-sm ${MODE_BAR.purchase}`} />
              {t("mode.purchase")} <b>{pct(salePurchase)} %</b> · {o("suppliersCount", { count: active.filter((s) => s.mode === "purchase").length })}
            </li>
            <li className="flex items-center gap-2">
              <i className={`size-2.5 rounded-sm ${MODE_BAR.consignment}`} />
              {t("mode.consignment")} <b>{pct(saleConsign)} %</b> · {o("consignorsCount", { count: active.filter((s) => s.mode === "consignment").length })}
            </li>
          </ul>
          <Note>{o("splitNote")}</Note>
        </Card>
      </div>

      <Card title={o("compare")} testId="suppliers-compare">
        <div className="grid gap-3 md:grid-cols-3">
          {cmp.map((s, k) => (
            <div key={k} className="flex min-w-0 flex-col gap-2">
              <Select value={String(s.id)} onValueChange={(v) => setCompare((c) => c.map((x, j) => (j === k ? Number(v) : x)))}>
                <SelectTrigger aria-label={o("compareSlot", { n: k + 1 })} className="w-full" data-testid={`compare-${k}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {active.map((x) => (
                    <SelectItem key={x.id} value={String(x.id)}>
                      {x.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex flex-col gap-2 rounded-lg border p-3">
                <div className="flex items-center justify-between gap-2">
                  <TypePill mode={s.mode} />
                  <button type="button" className="text-sm font-medium text-primary hover:underline" onClick={() => onOpen(s)}>
                    {o("openSheet")}
                  </button>
                </div>
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
                  {(["refs", "units", "stockSale", "plannedMargin", "outOfStock"] as Metric[]).map((m) => {
                    const v = metricOf(s, m);
                    const best = v === bestOf(cmp, m);
                    return [
                      <dt key={`${m}t`} className="text-muted-foreground">
                        {o(`metric.${m}`)}
                      </dt>,
                      <dd key={`${m}d`} className={`text-right tabular-nums ${best ? "font-semibold text-green-strong" : ""}`} data-best={best || undefined}>
                        {fmtMetric(m, v)}
                        {best && " ★"}
                      </dd>,
                    ];
                  })}
                  <dt className="text-muted-foreground/70">{o("revenue")}</dt>
                  <dd className="text-right text-muted-foreground/70">{t("soon")}</dd>
                  <dt className="text-muted-foreground/70">{o("sellThrough")}</dt>
                  <dd className="text-right text-muted-foreground/70">{t("soon")}</dd>
                </dl>
              </div>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{o("bestHint")}</p>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={o("todo")} role="group" data-testid="suppliers-todo">
        {FOCUSES.map((f) => (
          <div key={f} className={`flex flex-col items-start gap-1 rounded-xl border bg-card p-4 shadow-card ${focus === f ? "border-primary ring-1 ring-primary" : ""}`} data-focus={f}>
            <b className={`text-3xl leading-none font-bold tabular-nums ${FOCUS_TONE[f]}`}>{active.filter((s) => matchesFocus(s, f)).length}</b>
            <strong className="mt-1 text-base">{o(`focus.${f}.title`)}</strong>
            <span className="text-sm text-muted-foreground">{o(`focus.${f}.hint`, { rate: LOW_MARGIN_RATE })}</span>
            <Button size="sm" variant="outline" className="mt-2 h-auto max-w-full py-1 text-left whitespace-normal" aria-pressed={focus === f} onClick={() => setFocus((cur) => (cur === f ? null : f))}>
              {o(`focus.${f}.cta`)}
              <ChevronRightIcon />
            </Button>
          </div>
        ))}
      </div>

      <Card testId="suppliers-performance-table">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold">{o("table")}</h3>
          {focus && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold" data-testid="focus-chip">
              {o(`focus.${focus}.title`)}
              <button type="button" aria-label={o("clearFocus")} onClick={() => setFocus(null)}>
                <XIcon className="size-3.5" />
              </button>
            </span>
          )}
        </div>
        {focus && focus !== "noProduct" && <Note>{o(`focus.${focus}.note`, { rate: LOW_MARGIN_RATE })}</Note>}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full max-w-xs">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={o("searchPlaceholder")} aria-label={o("search")} className="pl-8" />
          </div>
          <span className="flex-1" />
          <Button variant="outline" disabled title={t("soonStep")}>
            <DownloadIcon />
            {o("export")}
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-sm [&_td]:whitespace-nowrap">
            <thead className="border-b text-muted-foreground">
              <tr>
                <th className="px-2 py-2 text-left font-medium">#</th>
                {th("name", o("col.supplier"))}
                <th className="px-2 py-2 text-left font-medium">{o("col.type")}</th>
                <th className="px-2 py-2 text-left font-medium">{o("col.family")}</th>
                {th("refs", o("col.refs"), true)}
                {th("units", o("col.units"), true)}
                {th("stockCost", o("col.stockCost"), true)}
                {th("stockSale", o("col.stockSale"), true)}
                {th("plannedMargin", o("col.plannedMargin"), true)}
                {th("rateOnCost", o("col.rateOnCost"), true)}
                {th("outOfStock", o("col.outOfStock"), true)}
                <th className="px-2 py-2 text-right font-medium text-muted-foreground/70">{o("revenue")}</th>
                <th className="px-2 py-2 text-right font-medium text-muted-foreground/70">{o("sellThrough")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s, i) => {
                const rate = marginOnCost(s);
                return (
                  <tr key={s.id} className="border-b last:border-0" data-supplier={s.code}>
                    <td className="px-2 py-2 text-muted-foreground">{i + 1}</td>
                    <td className="px-2 py-2">
                      <button type="button" className="font-medium text-primary hover:underline" onClick={() => onOpen(s)}>
                        {s.name}
                      </button>
                      <div className="text-xs text-muted-foreground">{s.code}</div>
                    </td>
                    <td className="px-2 py-2">
                      <TypePill mode={s.mode} />
                    </td>
                    <td className="px-2 py-2">{s.family || "—"}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{s.refs}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{units(s.units)}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{money(s.stockCost)}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{money(s.stockSale)}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{plannedMargin(s)} %</td>
                    <td className={`px-2 py-2 text-right tabular-nums ${s.refs && rate < LOW_MARGIN_RATE ? "font-semibold text-amber-strong" : ""}`}>{s.refs ? `${rate} %` : "—"}</td>
                    <td className="px-2 py-2 text-right tabular-nums">
                      {s.outOfStock ? <span className="rounded-full bg-red-l px-2 py-0.5 text-xs font-semibold text-red-strong">{s.outOfStock}</span> : "0"}
                    </td>
                    <td className="px-2 py-2 text-right text-muted-foreground">—</td>
                    <td className="px-2 py-2 text-right text-muted-foreground">—</td>
                  </tr>
                );
              })}
              {!rows.length && (
                <tr>
                  <td colSpan={13} className="px-2 py-6 text-center text-muted-foreground">
                    {o("empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function Legend() {
  const t = useTranslations("ui.suppliers.mode");
  return (
    <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <i className={`size-2.5 rounded-sm ${MODE_BAR.purchase}`} />
        {t("purchase")}
      </span>
      <span className="flex items-center gap-1.5">
        <i className={`size-2.5 rounded-sm ${MODE_BAR.consignment}`} />
        {t("consignment")}
      </span>
    </div>
  );
}

