"use client";

import type { ApexOptions } from "apexcharts";
import { ArrowDownIcon, ArrowUpIcon, ChevronRightIcon, DownloadIcon, SearchIcon, XIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useScTheme } from "../../context";
import {
  COMPARE_ROWS,
  type CompareRow,
  type Customer,
  type CustomerSort,
  FOCUSES,
  type Focus,
  OLD_PURCHASE_DAYS,
  SEGMENTS,
  type Segment,
  type SortKey,
  bestOf,
  demoPortfolio,
  matchesFocus,
  matchesQuery,
  nextSort,
  overviewFigures,
  periodDays,
  segmentOf,
  sortCustomers,
} from "../../lib/customers";
import { DateRangePicker, type RangeValue } from "../DateRangePicker";
import { RingChart } from "../products/charts";
import { money, units } from "../products/parts";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Card, Note, compact } from "../suppliers/parts";
import { Kpi, LastPurchase, SEGMENT_STYLE, ScoreBar, SegmentPill } from "./parts";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });
const FOCUS_TONE: Record<Focus, string> = { reactivate: "text-amber-strong", newToConfirm: "text-teal", unusedWallet: "text-gold-strong", birthdays: "text-purple" };
const RING_TOKENS = SEGMENTS.map((s) => SEGMENT_STYLE[s].token);
const RING_BARS = SEGMENTS.map((s) => SEGMENT_STYLE[s].bar);
/** Tableau « Meilleurs clients » : 15 premiers, sauf filtre ou recherche */
const TOP = 15;

type Props = {
  customers: Customer[];
  sites: string[];
  today: string;
  month: number;
  period: RangeValue;
  onPeriod: (p: RangeValue) => void;
  periodIso: { from: string; to: string };
  onOpen: (c: Customer) => void;
  onDirectory: (segment?: Segment) => void;
};

/**
 * Vue d'ensemble du module Clients (maquette validée le 15/12/2026) : période et site, 4 cartes, évolution du
 * portefeuille, CA par segment, comparateur de trois clients, ligne « À traiter », tableau des meilleurs clients.
 */
export function CustomersOverview({ customers, sites, today, month, period, onPeriod, periodIso, onOpen, onDirectory }: Props) {
  const t = useTranslations("ui.customers");
  const o = useTranslations("ui.customers.overview");
  const format = useFormatter();
  const { colors, mode } = useScTheme();
  const [site, setSite] = useState("all");
  const [sort, setSort] = useState<CustomerSort>({ key: "revenue", dir: -1 });
  const [focus, setFocus] = useState<Focus | null>(null);
  const [query, setQuery] = useState("");
  const active = useMemo(() => customers.filter((c) => c.active), [customers]);
  const [compare, setCompare] = useState<number[]>(() => [0, 5, 12].map((i) => active[i]?.id ?? active[0]?.id ?? 0));
  const pool = useMemo(() => active.filter((c) => site === "all" || c.site === site), [active, site]);
  const days = periodDays(periodIso.from, periodIso.to);
  const fig = overviewFigures(pool, days);

  // Évolution du portefeuille (12 mois de l'année de fin de période) ; mois de la période plus foncés
  const portfolio = demoPortfolio(pool.length);
  const year = Number(periodIso.to.slice(0, 4));
  const fromM = Number(periodIso.from.slice(5, 7)) - 1;
  const toM = Number(periodIso.to.slice(5, 7)) - 1;
  const crossYear = Number(periodIso.from.slice(0, 4)) < year;
  const inPeriod = (m: number) => (crossYear ? m >= fromM || m <= toM : m >= fromM && m <= toM);
  const months = Array.from({ length: 12 }, (_, m) => format.dateTime(new Date(year, m, 1), { month: "short" }));
  const monthKey = months.join();
  const options = useMemo<ApexOptions>(
    () => ({
      chart: { background: "transparent", fontFamily: "inherit", stacked: true, toolbar: { show: false }, zoom: { enabled: false }, animations: { enabled: false } },
      theme: { mode },
      colors: [colors.teal, colors.accent],
      plotOptions: { bar: { columnWidth: "55%", borderRadius: 4, borderRadiusApplication: "end", borderRadiusWhenStacked: "last" } },
      dataLabels: { enabled: false },
      legend: { show: true, position: "bottom", labels: { colors: colors.muted } },
      grid: { borderColor: colors.line, strokeDashArray: 3 },
      xaxis: {
        categories: months,
        labels: { style: { colors: months.map((_, m) => (inPeriod(m) ? colors.ink : colors.muted)) } },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: { labels: { style: { colors: colors.muted }, formatter: (v: number) => String(Math.round(v)) } },
      tooltip: { theme: mode, shared: true, intersect: false },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [colors, mode, monthKey, fromM, toM, crossYear],
  );
  const series = [
    { name: o("returning"), data: portfolio.map((m) => m.returning) },
    { name: o("added"), data: portfolio.map((m) => m.added) },
  ];
  const strongest = portfolio.reduce((bi, m, i) => (m.returning + m.added > portfolio[bi].returning + portfolio[bi].added ? i : bi), 0);

  const bySegment = SEGMENTS.map((s) => pool.filter((c) => segmentOf(c) === s).reduce((a, c) => a + c.revenue, 0));
  const ringTotal = bySegment.reduce((a, v) => a + v, 0);

  const cmp = compare.map((id) => active.find((c) => c.id === id) ?? active[0]).filter(Boolean);
  const fmtRow = (r: CompareRow, v: number | null) =>
    r === "lastDays" ? (v === null ? t("never") : t("daysAgo", { n: v })) : r === "revenue" || r === "basket" || r === "margin" ? money(v ?? 0) : units(v ?? 0);

  const filtered = sortCustomers(
    pool.filter((c) => (!focus || matchesFocus(c, focus, month)) && matchesQuery(c, query)),
    sort,
  );
  const rows = focus || query ? filtered : filtered.slice(0, TOP);
  const ranked = !focus && !query && sort.key === "revenue" && sort.dir === -1;

  const th = (key: SortKey, label: string, numeric?: boolean) => (
    <th className={`px-2 py-2 font-medium ${numeric ? "text-right" : "text-left"}`} aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
      <button type="button" className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => setSort((cur) => nextSort(cur, key))} data-sort={key}>
        {label}
        {sort.key === key && (sort.dir === 1 ? <ArrowUpIcon className="size-3.5" /> : <ArrowDownIcon className="size-3.5" />)}
      </button>
    </th>
  );

  return (
    <div className="flex flex-col gap-4" data-testid="customers-overview">
      <div>
        <h2 className="text-xl font-semibold">{o("title")}</h2>
        <p className="text-sm text-muted-foreground">{o("subtitle", { count: pool.length })}</p>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <DateRangePicker value={period} onChange={onPeriod} />
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{o("site")}</span>
          <Select value={site} onValueChange={setSite}>
            <SelectTrigger className="w-48" aria-label={o("site")} data-testid="customers-site">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{o("allSites")}</SelectItem>
              {sites.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label={o("revenue")} value={compact(fig.revenue)} hint={o("revenueHint")} example />
        <Kpi label={o("active")} value={fig.active} hint={o("activeHint")} example />
        <Kpi label={o("basket")} value={money(fig.basket)} hint={o("basketHint")} example />
        <Kpi label={o("repeat")} value={`${fig.repeatRate} %`} hint={o("repeatHint")} example />
      </div>

      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <Card title={o("portfolio")} subtitle={o("portfolioHint", { year })} testId="customers-portfolio">
          <div role="img" aria-label={o("portfolioAria")} className="min-h-[240px]">
            <Chart type="bar" height={240} options={options} series={series} />
          </div>
          <div>
            <div className="flex justify-between gap-3 border-t py-1.5 text-sm">
              <span className="text-muted-foreground">{o("added12")}</span>
              <b className="tabular-nums">{portfolio.reduce((a, m) => a + m.added, 0)}</b>
            </div>
            <div className="flex justify-between gap-3 border-t py-1.5 text-sm">
              <span className="text-muted-foreground">{o("strongest")}</span>
              <b>{months[strongest]}</b>
            </div>
            <div className="flex justify-between gap-3 border-t py-1.5 text-sm">
              <span className="text-muted-foreground">{o("idle", { n: OLD_PURCHASE_DAYS })}</span>
              <b className="tabular-nums">{pool.filter((c) => c.lastDays !== null && c.lastDays > OLD_PURCHASE_DAYS).length}</b>
            </div>
          </div>
        </Card>
        <Card title={o("bySegment")} subtitle={o("bySegmentHint")} testId="customers-by-segment">
          <RingChart
            legend
            chips={false}
            rows={SEGMENTS.map((s, i) => ({ key: s, label: t(`segment.${s}`), value: bySegment[i] }))}
            total={compact(ringTotal)}
            unit="FCFA"
            onSelect={(k) => onDirectory(k as Segment)}
            ariaLabel={o("bySegment")}
            tokens={RING_TOKENS}
            bars={RING_BARS}
          />
        </Card>
      </div>

      <Card title={o("compare")} testId="customers-compare">
        <div className="grid gap-3 md:grid-cols-3">
          {cmp.map((c, k) => (
            <div key={k} className="flex min-w-0 flex-col gap-2">
              <Select value={String(c.id)} onValueChange={(v) => setCompare((xs) => xs.map((x, j) => (j === k ? Number(v) : x)))}>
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
                  <SegmentPill segment={segmentOf(c)} />
                  <button type="button" className="text-sm font-medium text-primary hover:underline" onClick={() => onOpen(c)}>
                    {o("openSheet")}
                  </button>
                </div>
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
                  {COMPARE_ROWS.map((r) => {
                    const v = c[r];
                    const best = v !== null && v === bestOf(cmp, r);
                    return [
                      <dt key={`${r}t`} className="text-muted-foreground">
                        {o(`row.${r}`)}
                      </dt>,
                      <dd key={`${r}d`} className={`text-right tabular-nums ${best ? "font-semibold text-green-strong" : ""}`} data-best={best || undefined}>
                        {fmtRow(r, v)}
                        {best && " ★"}
                      </dd>,
                    ];
                  })}
                </dl>
              </div>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{o("bestHint")}</p>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={o("todo")} role="group" data-testid="customers-todo">
        {FOCUSES.map((f) => (
          <div key={f} className={`flex flex-col items-start gap-1 rounded-xl border bg-card p-4 shadow-card ${focus === f ? "border-primary ring-1 ring-primary" : ""}`} data-focus={f}>
            <b className={`text-3xl leading-none font-bold tabular-nums ${FOCUS_TONE[f]}`}>{pool.filter((c) => matchesFocus(c, f, month)).length}</b>
            <strong className="mt-1 text-base">{o(`focus.${f}.title`)}</strong>
            <span className="text-sm text-muted-foreground">{o(`focus.${f}.hint`, { month: format.dateTime(new Date(year, month - 1, 1), { month: "long" }) })}</span>
            <Button size="sm" variant="outline" className="mt-2 h-auto max-w-full py-1 text-left whitespace-normal" aria-pressed={focus === f} onClick={() => setFocus((cur) => (cur === f ? null : f))}>
              {o(`focus.${f}.cta`)}
              <ChevronRightIcon />
            </Button>
          </div>
        ))}
      </div>

      <Card testId="customers-best-table">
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
        <p className="-mt-1.5 text-sm text-muted-foreground">{o("tableHint")}</p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full max-w-xs">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchPlaceholder")} aria-label={t("search")} className="pl-8" />
          </div>
          <span className="flex-1" />
          <Button variant="outline" disabled title={t("soonStep")}>
            <DownloadIcon />
            {o("export")}
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] text-sm [&_td]:whitespace-nowrap">
            <thead className="border-b text-muted-foreground">
              <tr>
                <th className="px-2 py-2 text-left font-medium">#</th>
                {th("name", o("col.customer"))}
                <th className="px-2 py-2 text-left font-medium">{o("col.segment")}</th>
                {th("score", o("col.score"), true)}
                {th("visits", o("col.visits"), true)}
                {th("revenue", o("col.revenue"), true)}
                {th("basket", o("col.basket"), true)}
                {th("margin", o("col.margin"), true)}
                {th("lastDays", o("col.last"))}
                <th className="px-2 py-2 text-left font-medium">{o("col.family")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c, i) => (
                <tr key={c.id} className="border-b last:border-0" data-customer={c.code}>
                  <td className="px-2 py-2">
                    {ranked && i < 3 ? <span className="inline-flex size-6 items-center justify-center rounded-full bg-amber text-xs font-bold text-card">{i + 1}</span> : <span className="text-muted-foreground">{i + 1}</span>}
                  </td>
                  <td className="px-2 py-2">
                    <button type="button" className="font-medium text-primary hover:underline" onClick={() => onOpen(c)}>
                      {c.name}
                    </button>
                    <div className="text-xs text-muted-foreground">{c.code}</div>
                  </td>
                  <td className="px-2 py-2">
                    <SegmentPill segment={segmentOf(c)} />
                  </td>
                  <td className="px-2 py-2 text-right">
                    <ScoreBar value={c.score} />
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">{c.visits}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{money(c.revenue)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{c.basket ? money(c.basket) : "—"}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{money(c.margin)}</td>
                  <td className="px-2 py-2">
                    <LastPurchase days={c.lastDays} today={today} limit={OLD_PURCHASE_DAYS} />
                  </td>
                  <td className="px-2 py-2">{c.visits ? c.family : "—"}</td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={10} className="px-2 py-6 text-center text-muted-foreground">
                    {o("empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!focus && !query && filtered.length > TOP && (
          <div>
            <Button variant="outline" onClick={() => onDirectory()} data-testid="see-directory">
              {o("seeAll", { count: filtered.length })}
              <ChevronRightIcon />
            </Button>
          </div>
        )}
        <Note>{o("note")}</Note>
      </Card>
    </div>
  );
}
