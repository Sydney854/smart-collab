"use client";

import type { ApexOptions } from "apexcharts";
import { ChevronRightIcon, DiffIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useScTheme } from "../../context";
import { useIsoDate } from "../../lib/dates";
import { type Customer, type Ticket, WALLET_RULES, demoFavourites, demoInsight, demoTickets, demoWallet, levelOf, segmentOf } from "../../lib/customers";
import { DateRangePicker, type RangeValue } from "../DateRangePicker";
import { money, units } from "../products/parts";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { Card, Note, compact } from "../suppliers/parts";
import { ExampleTag, Kpi, Line, Tile, rowKey } from "./parts";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export const CUSTOMER_PILLS = ["insight", "purchases", "wallet", "best"] as const;
export type CustomerPill = (typeof CUSTOMER_PILLS)[number];

type Props = { customer: Customer; all: Customer[]; sites: string[]; today: string; period: RangeValue; onPeriod: (p: RangeValue) => void; periodIso: { from: string; to: string } };

/**
 * Performance du client (section pleine largeur sous la fiche, maquette validée le 15/12/2026) : période propre,
 * 4 pastilles (Insight, Achats, Portefeuille, Best seller). Valeurs d'exemple jusqu'aux ventes (lot 3) et au CRM (lot 5).
 */
export function CustomerPerformance({ customer: c, all, sites, today, period, onPeriod, periodIso }: Props) {
  const p = useTranslations("ui.customers.perf");
  const dmy = useIsoDate();
  const [pill, setPill] = useState<CustomerPill>("insight");
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const tickets = useMemo(() => demoTickets(c, today, sites), [c, today, sites]);
  const noPurchase = !c.visits && pill !== "wallet";

  return (
    <section className="flex flex-col gap-3" aria-label={p("title")} data-testid="customer-performance">
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{p("title")}</h2>
          <p className="text-sm text-muted-foreground">
            {p("subtitle", { name: c.name, from: dmy(periodIso.from), to: dmy(periodIso.to) })}
            <ExampleTag />
          </p>
        </div>
        <DateRangePicker value={period} onChange={onPeriod} />
      </div>
      <div role="tablist" aria-label={p("pills")} className="flex flex-wrap gap-2">
        {CUSTOMER_PILLS.map((k) => (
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
      {noPurchase ? (
        <Card title={p("noPurchase")} testId="perf-no-purchase">
          <Note>{p("noPurchaseNote")}</Note>
        </Card>
      ) : (
        <>
          {pill === "insight" && <InsightPanel customer={c} all={all} periodIso={periodIso} />}
          {pill === "purchases" && <PurchasesPanel customer={c} tickets={tickets} onOpen={setTicket} />}
          {pill === "wallet" && <WalletPanel customer={c} today={today} />}
          {pill === "best" && <BestPanel customer={c} today={today} />}
        </>
      )}
      <TicketDialog ticket={ticket} customer={c} onClose={() => setTicket(null)} />
    </section>
  );
}

function InsightPanel({ customer: c, all, periodIso }: { customer: Customer; all: Customer[]; periodIso: { from: string; to: string } }) {
  const p = useTranslations("ui.customers.perf");
  const format = useFormatter();
  const { colors, mode } = useScTheme();
  const i = demoInsight(c, periodIso.from, periodIso.to, all);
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
      colors: [colors.teal],
      plotOptions: { bar: { columnWidth: "55%", borderRadius: 4, borderRadiusApplication: "end" } },
      dataLabels: { enabled: false },
      grid: { borderColor: colors.line, strokeDashArray: 3 },
      xaxis: {
        categories: months,
        labels: { style: { colors: months.map((_, m) => (inPeriod(m) ? colors.ink : colors.muted)) } },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: { labels: { style: { colors: colors.muted }, formatter: (v: number) => compact(v) } },
      tooltip: { theme: mode, y: { formatter: (v: number) => money(v) } },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [colors, mode, monthKey, fromM, toM, crossYear],
  );
  const firstVisit = c.firstDays === null ? "—" : format.dateTime(new Date(Date.parse(`${periodIso.to}T12:00:00`) - c.firstDays * 86_400_000), { month: "long", year: "numeric" });
  return (
    <div className="flex flex-col gap-4" data-testid="perf-insight">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label={p("revenue")} value={compact(i.revenue)} hint={p("onPeriod")} />
        <Kpi label={p("margin")} value={compact(i.margin)} hint={p("marginHint", { rate: i.marginRate })} />
        <Kpi label={p("visits")} value={i.visits} hint={p("visitsHint")} />
        <Kpi label={p("basket")} value={money(i.basket)} hint={p("perVisit")} />
        <Kpi label={p("items")} value={units(i.items)} hint={p("itemsHint")} />
        <Kpi label={p("frequency")} value={p("days", { n: i.frequency })} hint={p("frequencyHint")} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <Card title={p("seasonality")} subtitle={p("seasonalityHint", { year })} testId="perf-seasonality">
          <div role="img" aria-label={p("seasonalityAria")} className="min-h-[240px]">
            <Chart type="bar" height={240} options={options} series={[{ name: p("bought"), data: i.months }]} />
          </div>
          <Note>{p("seasonalityNote")}</Note>
        </Card>
        <Card title={p("habits")} subtitle={p("habitsHint")}>
          <div className="grid grid-cols-2 gap-2">
            <Tile label={p("family")} value={c.family} tone="border-teal" />
            <Tile label={p("site")} value={c.site || "—"} tone="border-amber" />
            <Tile label={p("day")} value={p(`weekday.${i.day}`)} tone="border-blue" />
            <Tile label={p("payment")} value={p(`method.${i.payment}`)} tone="border-primary" />
          </div>
          <div className="mt-1">
            <Line label={p("since")} value={c.since} />
            <Line label={p("firstVisit")} value={firstVisit} />
            <Line label={p("rank")} value={`${i.rank} / ${i.of}`} />
            <Line label={p("score")} value={`${c.score} / 100`} />
          </div>
        </Card>
      </div>
    </div>
  );
}

function PurchasesPanel({ customer: c, tickets, onOpen }: { customer: Customer; tickets: Ticket[]; onOpen: (t: Ticket) => void }) {
  const p = useTranslations("ui.customers.perf");
  const dmy = useIsoDate();
  const total = tickets.reduce((a, t) => a + t.total, 0);
  const discounts = tickets.reduce((a, t) => a + t.lines.reduce((b, l) => b + l.discount, 0), 0);
  return (
    <div className="flex flex-col gap-4" data-testid="perf-purchases">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label={p("tickets")} value={tickets.length} hint={p("lastTickets")} />
        <Kpi label={p("amount")} value={compact(total)} hint={p("totalPaid")} />
        <Kpi label={p("discounts")} value={money(discounts)} hint={p("onTickets")} />
        <Kpi label={p("returns")} value={c.id % 4 === 1 ? 1 : 0} hint={p("returnsHint")} />
      </div>
      <Card title={p("lastPurchases")} subtitle={p("lastPurchasesHint")}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm [&_td]:whitespace-nowrap" data-testid="tickets-table">
            <thead className="border-b text-muted-foreground">
              <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
                <th className="text-left">{p("col.date")}</th>
                <th className="text-left">{p("col.ticket")}</th>
                <th className="text-left">{p("col.site")}</th>
                <th className="text-left">{p("col.seller")}</th>
                <th className="text-left">{p("col.payment")}</th>
                <th className="text-right">{p("col.items")}</th>
                <th className="text-right">{p("col.amount")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr key={t.number} tabIndex={0} onClick={() => onOpen(t)} onKeyDown={rowKey(() => onOpen(t))} className="cursor-pointer border-b last:border-0 hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none" data-ticket={t.number}>
                  <td className="px-2 py-2 font-semibold">{dmy(t.date)}</td>
                  <td className="px-2 py-2 text-muted-foreground">{t.number}</td>
                  <td className="px-2 py-2">{t.site}</td>
                  <td className="px-2 py-2">{t.seller}</td>
                  <td className="px-2 py-2">{p(`method.${t.payment}`)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{t.items}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{money(t.total)}</td>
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

function TicketDialog({ ticket: t, customer: c, onClose }: { ticket: Ticket | null; customer: Customer; onClose: () => void }) {
  const p = useTranslations("ui.customers.perf");
  const dmy = useIsoDate();
  return (
    <Dialog open={t !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl" data-testid="ticket-dialog">
        {t && (
          <>
            <div>
              <DialogTitle className="text-lg font-semibold">{p("ticketN", { number: t.number })}</DialogTitle>
              <DialogDescription>
                {c.name} · {dmy(t.date)}
              </DialogDescription>
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-3 text-sm sm:grid-cols-4">
              {[
                [p("col.site"), t.site],
                [p("col.seller"), t.seller],
                [p("col.payment"), p(`method.${t.payment}`)],
                [p("col.items"), t.items],
              ].map(([k, v]) => (
                <div key={String(k)}>
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="max-h-[50vh] overflow-auto">
              <table className="w-full text-sm" data-testid="ticket-lines">
                <thead className="border-b text-muted-foreground">
                  <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
                    <th className="text-left">{p("col.product")}</th>
                    <th className="text-right">{p("col.qty")}</th>
                    <th className="text-right">{p("col.unitPrice")}</th>
                    <th className="text-right">{p("col.discount")}</th>
                    <th className="text-right">{p("col.amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {t.lines.map((l) => (
                    <tr key={l.code} className="border-b">
                      <td className="px-2 py-2">
                        <b>{l.product}</b>
                        <div className="text-xs text-muted-foreground">{l.code}</div>
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">{l.qty}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{money(l.unitPrice)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{l.discount ? `− ${money(l.discount)}` : "—"}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{money(l.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={4} className="px-2 py-2 font-semibold">
                      {p("totalPaid")}
                    </td>
                    <td className="px-2 py-2 text-right font-semibold tabular-nums" data-testid="ticket-total">
                      {money(t.total)}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={4} className="px-2 py-1 text-muted-foreground">
                      {p("pointsEarned")}
                    </td>
                    <td className="px-2 py-1 text-right tabular-nums">+ {Math.round(t.total / WALLET_RULES.pointPer)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <Note>{p("ticketNote")}</Note>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function WalletPanel({ customer: c, today }: { customer: Customer; today: string }) {
  const p = useTranslations("ui.customers.perf");
  const t = useTranslations("ui.customers");
  const dmy = useIsoDate();
  const w = demoWallet(c, today);
  const level = levelOf(segmentOf(c));
  return (
    <div className="flex flex-col gap-4" data-testid="perf-wallet">
      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <Card title={p("wallet")} subtitle={p("walletHint")}>
          <div className="grid grid-cols-2 gap-2">
            <Tile label={p("creditNotes")} value={money(w.creditNotes)} tone="border-teal" />
            <Tile label={p("giftCards")} value={money(w.giftCards)} tone="border-purple" />
            <Tile label={p("storeCredit")} value={money(w.credit)} tone="border-amber" />
            <Tile label={p("points")} value={p("pointsN", { n: w.points })} tone="border-primary" />
          </div>
          <div className="mt-1">
            <Line label={p("level")} value={t(`level.${level}`)} />
            <Line label={p("pointsValue")} value={money(w.pointsValue)} />
            <Line label={p("creditLimit")} value={w.credit ? money(WALLET_RULES.creditLimit) : p("notAllowed")} />
            <Line label={p("oldestNote")} value={w.creditNotes ? p("daysAgo", { n: c.lastDays ?? 0 }) : "—"} />
          </div>
        </Card>
        <Card title={p("rules")} subtitle={p("rulesHint")}>
          <div>
            <Line label={p("rule.earn")} value={p("rule.earnValue", { amount: money(WALLET_RULES.pointPer) })} />
            <Line label={p("rule.value")} value={money(WALLET_RULES.pointValue)} />
            <Line label={p("rule.validity")} value={p("rule.months", { n: WALLET_RULES.creditValidityMonths })} />
            <Line label={p("rule.levels")} value={`${t("level.bronze")} · ${t("level.silver")} · ${t("level.gold")}`} />
          </div>
        </Card>
      </div>
      <Card title={p("moves")} subtitle={p("movesHint")}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-sm [&_td]:whitespace-nowrap" data-testid="wallet-moves">
            <thead className="border-b text-muted-foreground">
              <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
                <th className="text-left">{p("col.date")}</th>
                <th className="text-left">{p("col.kind")}</th>
                <th className="text-left">{p("col.ref")}</th>
                <th className="text-right">{p("col.move")}</th>
              </tr>
            </thead>
            <tbody>
              {w.moves.map((m, k) => (
                <tr key={k} className="border-b last:border-0">
                  <td className="px-2 py-2">{dmy(m.date)}</td>
                  <td className="px-2 py-2">{p(`kind.${m.kind}`)}</td>
                  <td className="px-2 py-2 text-muted-foreground">{/^[a-zA-Z]+$/.test(m.ref) ? p(`ref.${m.ref}`) : m.ref}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{!m.amount ? "—" : `${m.amount > 0 ? "+" : "−"} ${m.unit === "money" ? money(Math.abs(m.amount)) : units(Math.abs(m.amount))}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <Button variant="outline" disabled title={p("adjustWalletHint")}>
            <DiffIcon />
            {p("adjustWallet")}
          </Button>
        </div>
      </Card>
    </div>
  );
}

function BestPanel({ customer: c, today }: { customer: Customer; today: string }) {
  const p = useTranslations("ui.customers.perf");
  const dmy = useIsoDate();
  const list = demoFavourites(c, today);
  return (
    <Card title={p("bestTitle")} subtitle={p("bestHint")} testId="perf-best">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm [&_td]:whitespace-nowrap">
          <thead className="border-b text-muted-foreground">
            <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
              <th className="text-left">#</th>
              <th className="text-left">{p("col.product")}</th>
              <th className="text-left">{p("col.family")}</th>
              <th className="text-right">{p("col.qty")}</th>
              <th className="text-right">{p("col.amount")}</th>
              <th className="text-left">{p("col.last")}</th>
            </tr>
          </thead>
          <tbody>
            {list.map((b, i) => (
              <tr key={b.code} className="border-b last:border-0">
                <td className="px-2 py-2">{i < 3 ? <span className="inline-flex size-6 items-center justify-center rounded-full bg-amber text-xs font-bold text-card">{i + 1}</span> : <span className="text-muted-foreground">{i + 1}</span>}</td>
                <td className="px-2 py-2">
                  <b>{b.name}</b>
                  <div className="text-xs text-muted-foreground">{b.code}</div>
                </td>
                <td className="px-2 py-2">{b.family}</td>
                <td className="px-2 py-2 text-right tabular-nums">{b.qty}</td>
                <td className="px-2 py-2 text-right tabular-nums">{money(b.amount)}</td>
                <td className="px-2 py-2">{dmy(b.last)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Note>{p("bestNote")}</Note>
    </Card>
  );
}
