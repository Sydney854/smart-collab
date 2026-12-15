"use client";

import type { ApexOptions } from "apexcharts";
import { ChevronRightIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { type KeyboardEvent, useMemo, useState } from "react";
import { useScTheme } from "../../context";
import { useIsoDate } from "../../lib/dates";
import { type Payment, type PaymentStatus, type Supplier, demoBestProducts, demoInsight, demoPayments, demoSettlement, demoSiteStock } from "../../lib/suppliers";
import { DateRangePicker, type RangeValue } from "../DateRangePicker";
import { RingChart } from "../products/charts";
import { money, units } from "../products/parts";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { Card, ExampleTag, Kpi, Note, compact } from "./parts";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export const PERF_PILLS = ["insight", "settlement", "stock", "best"] as const;
export type PerfPill = (typeof PERF_PILLS)[number];
const STATUS_TONE: Record<PaymentStatus, string> = { paid: "bg-teal-l text-teal", partial: "bg-amber-l text-amber-strong", due: "bg-muted text-ink-2", late: "bg-red-l text-red-strong" };
const ABC_TONE = { A: "bg-green-l text-green-strong", B: "bg-blue-l text-blue", C: "bg-muted text-ink-2" } as const;

function StatusPill({ status }: { status: PaymentStatus }) {
  const t = useTranslations("ui.suppliers.perf.status");
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${STATUS_TONE[status]}`}>{t(status)}</span>;
}

/**
 * Performance du fournisseur (section pleine largeur sous la fiche, maquette validée le 14/12/2026) :
 * période propre, 4 pastilles (Insight, Règlement, Stock et classement, Best seller). Valeurs d'exemple
 * jusqu'aux ventes (lot 3) et aux achats (lot 4).
 */
export function SupplierPerformance({ supplier: s, sites, period, onPeriod, periodIso, onSeeProducts }: { supplier: Supplier; sites: string[]; period: RangeValue; onPeriod: (p: RangeValue) => void; periodIso: { from: string; to: string }; onSeeProducts?: () => void }) {
  const p = useTranslations("ui.suppliers.perf");
  const dmy = useIsoDate();
  const [pill, setPill] = useState<PerfPill>("insight");
  const [payment, setPayment] = useState<Payment | null>(null);
  const consignment = s.mode === "consignment";

  return (
    <section className="flex flex-col gap-3" aria-label={p("title")} data-testid="supplier-performance">
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{p("title")}</h2>
          <p className="text-sm text-muted-foreground">
            {p("subtitle", { name: s.name, from: dmy(periodIso.from), to: dmy(periodIso.to) })}
            <ExampleTag />
          </p>
        </div>
        <DateRangePicker value={period} onChange={onPeriod} />
      </div>
      <div role="tablist" aria-label={p("pills")} className="flex flex-wrap gap-2">
        {PERF_PILLS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={pill === k}
            onClick={() => setPill(k)}
            data-pill={k}
            className="rounded-full border bg-card px-3.5 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-selected:border-selection aria-selected:bg-selection aria-selected:text-selection-foreground"
          >
            {p(`pill.${k}`)}
          </button>
        ))}
      </div>
      {pill === "insight" && <InsightPanel supplier={s} periodIso={periodIso} />}
      {pill === "settlement" && <SettlementPanel supplier={s} periodIso={periodIso} onOpen={setPayment} />}
      {pill === "stock" && <StockPanel supplier={s} sites={sites} />}
      {pill === "best" && <BestPanel supplier={s} periodIso={periodIso} onSeeProducts={onSeeProducts} />}
      <PaymentDialog payment={payment} supplier={s} consignment={consignment} onClose={() => setPayment(null)} />
    </section>
  );
}

function InsightPanel({ supplier: s, periodIso }: { supplier: Supplier; periodIso: { from: string; to: string } }) {
  const p = useTranslations("ui.suppliers.perf");
  const format = useFormatter();
  const { colors, mode } = useScTheme();
  const i = demoInsight(s, periodIso.from, periodIso.to);
  const consignment = s.mode === "consignment";
  const year = Number(periodIso.to.slice(0, 4));
  const fromM = Number(periodIso.from.slice(5, 7)) - 1;
  const toM = Number(periodIso.to.slice(5, 7)) - 1;
  const crossYear = Number(periodIso.from.slice(0, 4)) < year;
  const inPeriod = (m: number) => (crossYear ? m >= fromM || m <= toM : m >= fromM && m <= toM);
  const months = Array.from({ length: 12 }, (_, m) => format.dateTime(new Date(year, m, 1), { month: "short" }));
  const monthKey = months.join();
  const options = useMemo<ApexOptions>(
    () => ({
      chart: { background: "transparent", fontFamily: "inherit", toolbar: { show: false }, zoom: { enabled: false }, animations: { enabled: false } },
      theme: { mode },
      colors: [colors.teal, colors.amber],
      stroke: { width: [0, 2.5], curve: "smooth" },
      markers: { size: [0, 4], strokeColors: colors.card, strokeWidth: 2 },
      plotOptions: { bar: { columnWidth: "55%", borderRadius: 4, borderRadiusApplication: "end" } },
      dataLabels: { enabled: false },
      legend: { show: true, position: "bottom", labels: { colors: colors.muted } },
      grid: { borderColor: colors.line, strokeDashArray: 3 },
      xaxis: {
        categories: months,
        labels: { style: { colors: months.map((_, m) => (inPeriod(m) ? colors.ink : colors.muted)), fontWeight: 400 } },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: { labels: { style: { colors: colors.muted }, formatter: (v: number) => compact(v) } },
      tooltip: { theme: mode, y: { formatter: (v: number) => money(v) } },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [colors, mode, monthKey, fromM, toM, crossYear],
  );
  const series = [
    { name: p("revenueSold"), type: "column", data: i.months.map((m) => m.revenue) },
    { name: consignment ? p("receivedDeposited") : p("received"), type: "line", data: i.months.map((m) => m.received) },
  ];
  const tile = (label: string, value: string, tone: string) => (
    <div className={`flex flex-col gap-0.5 rounded-lg border-l-4 bg-muted/50 px-3 py-2 ${tone}`}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <b className="text-lg tabular-nums">{value}</b>
    </div>
  );
  const line = (label: string, value: string) => (
    <div className="flex justify-between gap-3 border-t py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <b className="tabular-nums">{value}</b>
    </div>
  );
  return (
    <div className="flex flex-col gap-4" data-testid="perf-insight">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label={p("revenue")} value={compact(i.revenue)} hint="FCFA" />
        <Kpi label={p("marginMade")} value={compact(i.margin)} hint={p("rateOnCostHint", { rate: i.rateOnCost })} />
        <Kpi label={consignment ? p("deposits") : p("orders")} value={compact(i.received)} hint={p("notes", { count: i.deliveryNotes })} />
        <Kpi label={p("unitsSold")} value={units(i.unitsSold)} hint={p("refs", { count: i.references })} />
        <Kpi label={p("transferred")} value={units(i.transferred)} hint={`A ${i.byClass.A} · B ${i.byClass.B} · C ${i.byClass.C}`} />
        <Kpi label={p("sellThrough")} value={`${i.sellThrough} %`} hint={p("sellThroughHint")} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <Card title={p("seasonality")} subtitle={p("seasonalityHint", { year })} testId="perf-seasonality">
          <div role="img" aria-label={p("seasonalityAria")} className="min-h-[260px]">
            <Chart type="line" height={260} options={options} series={series} />
          </div>
          <Note>{p("seasonalityNote")}</Note>
        </Card>
        <Card title={p("profitability")} subtitle={p("profitabilityHint")}>
          <div className="grid grid-cols-2 gap-2">
            {tile(p("revenueMade"), compact(i.revenue), "border-teal")}
            {tile(consignment ? p("cessionPrice") : p("purchaseCost"), compact(i.cost), "border-blue")}
            {tile(p("margin"), compact(i.margin), "border-green")}
            {tile(p("rateOnCost"), `${i.rateOnCost} %`, "border-purple")}
          </div>
          <div className="mt-1">
            {line(p("rateOnRevenue"), `${i.rateOnRevenue} %`)}
            {line(p("basket"), money(i.basket))}
            {line(p("dormant"), String(i.dormant))}
            {line(p("neverSold"), String(i.neverSold))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function SettlementPanel({ supplier: s, periodIso, onOpen }: { supplier: Supplier; periodIso: { from: string; to: string }; onOpen: (p: Payment) => void }) {
  const p = useTranslations("ui.suppliers.perf");
  const dmy = useIsoDate();
  const format = useFormatter();
  const { colors, mode } = useScTheme();
  const consignment = s.mode === "consignment";
  const st = demoSettlement(s, periodIso.from, periodIso.to);
  const payments = demoPayments(s, periodIso.to);
  const late = payments.filter((x) => x.status === "late").length;
  const options = useMemo<ApexOptions>(
    () => ({
      chart: { background: "transparent", fontFamily: "inherit", toolbar: { show: false }, zoom: { enabled: false }, animations: { enabled: false } },
      theme: { mode },
      colors: [colors.teal],
      stroke: { width: 2.5, curve: "straight" },
      fill: { type: "gradient", gradient: { shadeIntensity: 0, opacityFrom: 0.45, opacityTo: 0.06, stops: [0, 100] } },
      markers: { size: 4, strokeColors: colors.card, strokeWidth: 2 },
      dataLabels: { enabled: false },
      grid: { borderColor: colors.line, strokeDashArray: 3 },
      xaxis: { categories: st.points.map((x) => dmy(x.date).slice(0, 5)), labels: { style: { colors: colors.muted } }, axisBorder: { show: false }, axisTicks: { show: false } },
      yaxis: { max: st.due * 1.05, min: 0, labels: { style: { colors: colors.muted }, formatter: (v: number) => compact(v) } },
      annotations: { yaxis: [{ y: st.due, borderColor: colors.muted, strokeDashArray: 5, label: { text: p("amountDue"), borderWidth: 0, style: { background: "transparent", color: colors.muted } } }] },
      tooltip: { theme: mode, y: { formatter: (v: number) => money(v) } },
    }),
    [colors, mode, st.due, st.points, dmy, p],
  );
  const line = (label: string, value: string) => (
    <div className="flex justify-between gap-3 border-t py-2.5 text-sm first:border-0">
      <span className="text-muted-foreground">{label}</span>
      <b className="text-right">{value}</b>
    </div>
  );
  const rhythm = consignment ? p("monthlyPoint") : s.paymentTermsDays ? p("days", { n: s.paymentTermsDays }) : p("cash");
  const open = (x: Payment) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen(x);
    }
  };
  return (
    <div className="flex flex-col gap-4" data-testid="perf-settlement">
      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <Card title={p("payments")} subtitle={consignment ? p("paymentsConsignment") : p("paymentsPurchase")}>
          <div className="grid grid-cols-3 gap-2">
            <Kpi label={p("due")} value={compact(st.due)} />
            <Kpi label={consignment ? p("reversed") : p("paid")} value={compact(st.paid)} />
            <Kpi label={p("rest")} value={<span className={st.rest ? "text-amber-strong" : ""}>{compact(st.rest)}</span>} />
          </div>
          <div role="img" aria-label={p("paymentsAria")} className="min-h-[220px]">
            <Chart type="area" height={220} options={options} series={[{ name: consignment ? p("reversedCumul") : p("paidCumul"), data: st.points.map((x) => x.value) }]} />
          </div>
        </Card>
        <Card title={p("conditions")} subtitle={consignment ? p("conditionsConsignment") : p("conditionsPurchase")} className="justify-start" testId="perf-conditions">
          <div className="flex flex-1 flex-col justify-around">
            {line(consignment ? p("rhythm") : p("terms"), rhythm)}
            {line(p("dueDate"), consignment ? p("dueDayNext", { n: s.paymentDueDay ?? 10 }) : p("endOfMonth"))}
            {line(p("averageDelay"), p("days", { n: st.averageDelay }))}
            {line(p("late"), p("pieces", { count: late }))}
          </div>
        </Card>
      </div>
      <Card title={consignment ? p("reversals") : p("payments")} subtitle={p("tableHint")}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm [&_td]:whitespace-nowrap" data-testid="payments-table">
            <thead className="border-b text-muted-foreground">
              <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
                <th className="text-left">{p("col.month")}</th>
                <th className="text-left">{p("col.piece")}</th>
                <th className="text-left">{p("col.method")}</th>
                <th className="text-left">{p("col.status")}</th>
                <th className="text-left">{p("col.due")}</th>
                <th className="text-right">{p("col.amount")}</th>
                <th className="text-right">{p("col.paid")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {payments.map((x) => (
                <tr key={x.piece} tabIndex={0} onClick={() => onOpen(x)} onKeyDown={open(x)} className="cursor-pointer border-b last:border-0 hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none" data-piece={x.piece}>
                  <td className="px-2 py-2 font-semibold">{format.dateTime(new Date(`${x.month}-01T12:00:00`), { month: "short", year: "numeric" })}</td>
                  <td className="px-2 py-2 text-muted-foreground">{x.piece}</td>
                  <td className="px-2 py-2">{x.method ? p(`method.${x.method}`) : "—"}</td>
                  <td className="px-2 py-2">
                    <StatusPill status={x.status} />
                  </td>
                  <td className="px-2 py-2">{dmy(x.dueDate)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{money(x.total)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{money(x.paid)}</td>
                  <td className="px-2 py-2 text-muted-foreground">
                    <ChevronRightIcon className="size-4" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function PaymentDialog({ payment, supplier: s, consignment, onClose }: { payment: Payment | null; supplier: Supplier; consignment: boolean; onClose: () => void }) {
  const p = useTranslations("ui.suppliers.perf");
  const dmy = useIsoDate();
  const format = useFormatter();
  return (
    <Dialog open={payment !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl" data-testid="payment-dialog">
        {payment && (
          <>
            <div>
              <DialogTitle className="text-lg font-semibold">{p(consignment ? "reversalN" : "paymentN", { piece: payment.piece })}</DialogTitle>
              <DialogDescription>
                {s.name} · {format.dateTime(new Date(`${payment.month}-01T12:00:00`), { month: "long", year: "numeric" })}
              </DialogDescription>
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-muted-foreground">{p("col.status")}</dt>
                <dd>
                  <StatusPill status={payment.status} />
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{p("col.due")}</dt>
                <dd className="font-semibold">{dmy(payment.dueDate)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{p("col.method")}</dt>
                <dd className="font-semibold">{payment.method ? p(`method.${payment.method}`) : "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{p("col.paid")}</dt>
                <dd className="font-semibold tabular-nums">{money(payment.paid)}</dd>
              </div>
            </dl>
            <div className="max-h-[50vh] overflow-auto">
              <table className="w-full text-sm" data-testid="payment-lines">
                <thead className="border-b text-muted-foreground">
                  <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
                    <th className="text-left">{p("col.product")}</th>
                    <th className="text-right">{p("col.qty")}</th>
                    <th className="text-right">{consignment ? p("cessionPrice") : p("purchasePrice")}</th>
                    <th className="text-right">{p("col.amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {payment.lines.map((l) => (
                    <tr key={l.code} className="border-b">
                      <td className="px-2 py-2">
                        <b>{l.product}</b>
                        <div className="text-xs text-muted-foreground">{l.code}</div>
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">{l.qty}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{money(l.unitPrice)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{money(l.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3} className="px-2 py-2 font-semibold">
                      {consignment ? p("totalReverse") : p("totalPay")}
                    </td>
                    <td className="px-2 py-2 text-right font-semibold tabular-nums" data-testid="payment-total">
                      {money(payment.total)}
                    </td>
                  </tr>
                  {payment.paid < payment.total && (
                    <tr>
                      <td colSpan={3} className="px-2 py-1 text-muted-foreground">
                        {p("rest")}
                      </td>
                      <td className="px-2 py-1 text-right font-semibold text-amber-strong tabular-nums">{money(payment.total - payment.paid)}</td>
                    </tr>
                  )}
                </tfoot>
              </table>
            </div>
            <Note>{consignment ? p("detailConsignment") : p("detailPurchase")}</Note>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function StockPanel({ supplier: s, sites }: { supplier: Supplier; sites: string[] }) {
  const p = useTranslations("ui.suppliers.perf");
  const values = demoSiteStock(s, sites);
  const total = values.reduce((a, v) => a + v, 0);
  const rotation = (1 + ((s.id * 37) % 100) / 100).toFixed(1);
  const tile = (label: string, value: string, tone: string) => (
    <div className={`flex flex-col gap-0.5 rounded-lg border-l-4 bg-muted/50 px-3 py-2 ${tone}`}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <b className="text-lg tabular-nums">{value}</b>
    </div>
  );
  const line = (label: string, value: string | number) => (
    <div className="flex justify-between gap-3 border-t py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <b className="tabular-nums">{value}</b>
    </div>
  );
  return (
    <div className="grid gap-4 xl:grid-cols-2" data-testid="perf-stock">
      <Card title={p("siteStock")} subtitle={p("siteStockHint")}>
        <RingChart legend chips={false} rows={sites.map((name, i) => ({ key: name, label: name, value: values[i] }))} total={compact(total)} unit="FCFA" onSelect={() => {}} ariaLabel={p("siteStock")} />
      </Card>
      <Card title={p("classes")} subtitle={p("classesHint")}>
        <div className="grid grid-cols-2 gap-2">
          {tile(p("classN", { c: "A" }), p("refsShort", { n: Math.round(s.refs * 0.2) }), "border-green")}
          {tile(p("classN", { c: "B" }), p("refsShort", { n: Math.round(s.refs * 0.3) }), "border-blue")}
          {tile(p("classN", { c: "C" }), p("refsShort", { n: Math.round(s.refs * 0.5) }), "border-purple")}
          {tile(p("rotation"), `${rotation.replace(".", ",")}×`, "border-teal")}
        </div>
        <div className="mt-1">
          {line(p("stockCost"), money(s.stockCost))}
          {line(p("stockSale"), money(s.stockSale))}
          {line(p("outOfStock"), s.outOfStock)}
          {line(p("dormant"), Math.round(s.refs * 0.18))}
        </div>
      </Card>
    </div>
  );
}

function BestPanel({ supplier: s, periodIso, onSeeProducts }: { supplier: Supplier; periodIso: { from: string; to: string }; onSeeProducts?: () => void }) {
  const p = useTranslations("ui.suppliers.perf");
  const best = demoBestProducts(s, demoInsight(s, periodIso.from, periodIso.to).revenue);
  return (
    <Card title={p("bestTitle")} subtitle={p("bestHint")} testId="perf-best">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <thead className="border-b text-muted-foreground">
            <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
              <th className="text-left">#</th>
              <th className="text-left">{p("col.product")}</th>
              <th className="text-left">{p("col.class")}</th>
              <th className="text-right">{p("revenue")}</th>
              <th className="text-right">{p("col.sold")}</th>
              <th className="text-right">{p("rotation")}</th>
              <th className="text-right">{p("col.stock")}</th>
            </tr>
          </thead>
          <tbody>
            {best.map((b, i) => (
              <tr key={b.code} className="border-b last:border-0">
                <td className="px-2 py-2 text-muted-foreground">{i + 1}</td>
                <td className="px-2 py-2">
                  <b className="whitespace-nowrap">{b.name}</b>
                  <div className="text-xs text-muted-foreground">{b.code}</div>
                </td>
                <td className="px-2 py-2">
                  <span className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-bold ${ABC_TONE[b.abc]}`}>{b.abc}</span>
                </td>
                <td className="px-2 py-2 text-right tabular-nums">{money(b.revenue)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{b.sold}</td>
                <td className="px-2 py-2 text-right tabular-nums">{String(b.rotation).replace(".", ",")}×</td>
                <td className={`px-2 py-2 text-right tabular-nums ${b.stock ? "" : "text-red-strong"}`}>{b.stock}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <Button variant="outline" onClick={onSeeProducts} disabled={!onSeeProducts} title={onSeeProducts ? undefined : p("soon")}>
          {p("seeAll")}
          <ChevronRightIcon />
        </Button>
      </div>
    </Card>
  );
}
