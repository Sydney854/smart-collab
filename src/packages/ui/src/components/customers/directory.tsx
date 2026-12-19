"use client";

import { ArrowDownIcon, ArrowUpIcon, LayoutGridIcon, ListIcon, PlusIcon, SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { type Customer, type CustomerSort, OLD_PURCHASE_DAYS, SEGMENTS, type Segment, type SortKey, WALLET_RULES, activeIn, matchesQuery, nextSort, segmentOf, sortCustomers } from "../../lib/customers";
import { useIsoDate } from "../../lib/dates";
import { units } from "../products/parts";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { compact } from "../suppliers/parts";
import { Avatar, ExampleTag, Kpi, LastPurchase, ScoreBar, SegmentPill, rowKey } from "./parts";

type Props = {
  customers: Customer[];
  days: number;
  period: { from: string; to: string };
  today: string;
  segment: Segment | "all";
  onSegment: (s: Segment | "all") => void;
  onOpen: (c: Customer) => void;
  onNew: () => void;
  canCreate: boolean;
};

/**
 * Répertoire des clients (accueil du sous-onglet, maquette validée le 15/12/2026) : filtre Segment, 5 cartes,
 * recherche par nom, téléphone ou code, Liste / Mosaïque ; un clic ouvre la fiche.
 */
export function CustomersDirectory({ customers, days, period, today, segment, onSegment, onOpen, onNew, canCreate }: Props) {
  const t = useTranslations("ui.customers");
  const d = useTranslations("ui.customers.directory");
  const dmy = useIsoDate();
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"list" | "mosaic">("list");
  const active = customers.filter((c) => c.active);
  // Tri par clic sur les en-têtes (décision du 19/12/2026) ; liste continue sans pages, comme Produits
  const [sort, setSort] = useState<CustomerSort>({ key: "revenue", dir: -1 });
  const byName = active.filter((c) => (segment === "all" || segmentOf(c) === segment) && matchesQuery(c, query)).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const list = sortCustomers(byName, sort);
  const archived = customers.filter((c) => !c.active && matchesQuery(c, query));
  const ranked = segment === "all" && !query && sort.key === "revenue" && sort.dir === -1;
  const th = (key: SortKey, label: ReactNode, numeric?: boolean) => (
    <th className={numeric ? "text-right" : "text-left"} aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
      <button type="button" className="inline-flex items-center gap-1 font-medium hover:text-foreground" onClick={() => setSort((cur) => nextSort(cur, key))} data-sort={key}>
        {label}
        {sort.key === key && (sort.dir === 1 ? <ArrowUpIcon className="size-3.5" /> : <ArrowDownIcon className="size-3.5" />)}
      </button>
    </th>
  );
  const wallet = active.reduce((a, c) => a + c.wallet + c.points * WALLET_RULES.pointValue, 0);

  return (
    <div className="flex flex-col gap-4" data-testid="customers-directory">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h2 className="text-xl font-semibold">{d("title")}</h2>
          <p className="text-sm text-muted-foreground">{d("subtitle", { from: dmy(period.from), to: dmy(period.to) })}</p>
        </div>
        <Select value={segment} onValueChange={(v) => onSegment(v as Segment | "all")}>
          <SelectTrigger className="w-48" aria-label={d("segmentFilter")} data-testid="customers-segment">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{d("allSegments")}</SelectItem>
            {SEGMENTS.map((s) => (
              <SelectItem key={s} value={s}>
                {t(`segment.${s}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {canCreate && (
          <Button onClick={onNew} data-testid="customer-new">
            <PlusIcon />
            {d("new")}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Kpi label={d("kpi.customers")} value={active.length} hint={d("kpi.customersHint")} />
        <Kpi label={d("kpi.active")} value={active.filter((c) => activeIn(c, days)).length} hint={d("kpi.activeHint")} example />
        <Kpi label={d("kpi.new")} value={active.filter((c) => segmentOf(c) === "new").length} hint={d("kpi.newHint")} example />
        <Kpi label={d("kpi.vip")} value={active.filter((c) => segmentOf(c) === "vip").length} hint={d("kpi.vipHint")} example />
        <Kpi label={d("kpi.wallet")} value={compact(wallet)} hint={d("kpi.walletHint")} example />
      </div>

      <div className="flex flex-col gap-2.5 rounded-xl border bg-card p-2.5 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full max-w-sm">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchPlaceholder")} aria-label={t("search")} className="pl-8" data-testid="customer-search" />
          </div>
          <span className="text-sm text-muted-foreground">{d("count", { count: list.length })}</span>
          <span className="flex-1" />
          <div role="group" aria-label={d("display")} className="inline-flex rounded-lg border p-0.5">
            {(["list", "mosaic"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm text-muted-foreground hover:text-foreground aria-pressed:bg-muted aria-pressed:font-medium aria-pressed:text-foreground"
              >
                {v === "list" ? <ListIcon className="size-4" /> : <LayoutGridIcon className="size-4" />}
                {d(v)}
              </button>
            ))}
          </div>
        </div>

        {view === "list" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] text-sm [&_td]:whitespace-nowrap">
              <thead className="border-b text-muted-foreground">
                <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
                  <th className="text-left">#</th>
                  {th("name", d("col.customer"))}
                  <th className="text-left">{d("col.segment")}</th>
                  <th className="text-left">{d("col.phone")}</th>
                  <th className="text-left">{d("col.site")}</th>
                  {th("visits", d("col.visits"), true)}
                  {th(
                    "revenue",
                    <>
                      {d("col.revenue")}
                      <ExampleTag />
                    </>,
                    true,
                  )}
                  {th("basket", d("col.basket"), true)}
                  {th("lastDays", d("col.last"))}
                  {th("score", d("col.score"), true)}
                </tr>
              </thead>
              <tbody>
                {list.map((c, i) => {
                  const s = segmentOf(c);
                  return (
                    <tr key={c.id} tabIndex={0} onClick={() => onOpen(c)} onKeyDown={rowKey(() => onOpen(c))} className="cursor-pointer border-b last:border-0 hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none" data-customer={c.code}>
                      <td className="px-2 py-2">
                        {ranked && i < 3 ? <span className="inline-flex size-6 items-center justify-center rounded-full bg-amber text-xs font-bold text-card">{i + 1}</span> : <span className="text-muted-foreground">{i + 1}</span>}
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex items-center gap-2.5">
                          <Avatar customer={c} segment={s} />
                          <div className="min-w-0">
                            <b className="block truncate">{c.name}</b>
                            <span className="text-xs text-muted-foreground">{c.code}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2">
                        <SegmentPill segment={s} />
                      </td>
                      <td className="px-2 py-2">{c.phone || "—"}</td>
                      <td className="px-2 py-2">{c.site || "—"}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{c.visits}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{units(c.revenue)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{c.basket ? units(c.basket) : "—"}</td>
                      <td className="px-2 py-2">
                        <LastPurchase days={c.lastDays} today={today} limit={OLD_PURCHASE_DAYS} />
                      </td>
                      <td className="px-2 py-2 text-right">
                        <ScoreBar value={c.score} />
                      </td>
                    </tr>
                  );
                })}
                {!list.length && (
                  <tr>
                    <td colSpan={10} className="px-2 py-6 text-center text-muted-foreground">
                      {d("empty")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-2.5" data-testid="customer-mosaic">
            {list.map((c) => {
              const s = segmentOf(c);
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => onOpen(c)} className="flex h-full w-full flex-col items-start gap-1.5 rounded-xl border p-3 text-left text-sm hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                    <Avatar customer={c} segment={s} />
                    <b className="max-w-full truncate">{c.name}</b>
                    <SegmentPill segment={s} />
                    <span className="text-muted-foreground">{c.site || "—"}</span>
                    <span>
                      {d("lastShort")}{" "}
                      <b className={c.lastDays !== null && c.lastDays > OLD_PURCHASE_DAYS ? "text-amber-strong" : ""}>{c.lastDays === null ? t("never") : t("daysAgo", { n: c.lastDays })}</b>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {archived.length > 0 && (
        <details className="rounded-xl border bg-card p-3 text-sm shadow-card" data-testid="customer-archived">
          <summary className="cursor-pointer font-medium">{d("archived", { count: archived.length })}</summary>
          <ul className="mt-2 flex flex-col gap-1">
            {archived.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => onOpen(c)} className="text-primary hover:underline">
                  {c.name}
                </button>{" "}
                <span className="text-muted-foreground">
                  · {c.code}
                  {c.archiveReason ? ` · ${c.archiveReason}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="text-sm text-muted-foreground">{d("legend", { n: OLD_PURCHASE_DAYS })}</p>
    </div>
  );
}
