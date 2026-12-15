"use client";

import { LayoutGridIcon, ListIcon, PlusIcon, SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { LOW_MARGIN_RATE, LOW_SELL_THROUGH, type ModeFilter, type Supplier, byMode, marginOnCost, matchesQuery, periodFigures, sellThrough } from "../../lib/suppliers";
import { units } from "../products/parts";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { ExampleTag, Initials, Kpi, ModeSwitch, TypePill, compact } from "./parts";

/**
 * Répertoire des fournisseurs (page d'accueil du sous-onglet, maquette validée le 14/12/2026) :
 * 5 cartes, recherche, Liste / Mosaïque ; tableau classé par CA. La fiche s'ouvre au clic sur une ligne ou une tuile.
 */
export function SuppliersDirectory({ suppliers, days, onOpen, onNew, canCreate }: { suppliers: Supplier[]; days: number; onOpen: (s: Supplier) => void; onNew: () => void; canCreate: boolean }) {
  const t = useTranslations("ui.suppliers");
  const d = useTranslations("ui.suppliers.directory");
  const [mode, setMode] = useState<ModeFilter>("all");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"list" | "mosaic">("list");
  const active = suppliers.filter((s) => s.active);
  const scoped = byMode(active, mode);
  const list = scoped.filter((s) => matchesQuery(s, query)).sort((a, b) => b.revenue14 - a.revenue14 || a.name.localeCompare(b.name, "fr"));
  const archived = suppliers.filter((s) => !s.active && matchesQuery(s, query) && (mode === "all" || s.mode === mode));
  const terms = (s: Supplier) => (s.mode === "consignment" ? d("monthly") : s.paymentTermsDays ? d("days", { n: s.paymentTermsDays }) : d("cash"));
  const open = (s: Supplier) => () => onOpen(s);
  const key = (s: Supplier) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen(s);
    }
  };

  return (
    <div className="flex flex-col gap-4" data-testid="suppliers-directory">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h2 className="text-xl font-semibold">{d("title")}</h2>
          <p className="text-sm text-muted-foreground">{d("subtitle")}</p>
        </div>
        <ModeSwitch value={mode} onChange={setMode} />
        {canCreate && (
          <Button onClick={onNew} data-testid="supplier-new">
            <PlusIcon />
            {d("new")}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Kpi label={d("kpi.suppliers")} value={active.length} hint={d("kpi.suppliersHint")} />
        <Kpi label={d("kpi.active")} value={active.filter((s) => s.revenue14 > 0).length} hint={d("kpi.activeHint")} example />
        <Kpi label={d("kpi.consignors")} value={active.filter((s) => s.mode === "consignment").length} hint={t("mode.consignment")} />
        <Kpi label={d("kpi.stockCost")} value={compact(scoped.reduce((a, s) => a + s.stockCost, 0))} hint={d("kpi.stockCostHint")} />
        <Kpi label={d("kpi.stockSale")} value={compact(scoped.reduce((a, s) => a + s.stockSale, 0))} hint={d("kpi.stockSaleHint")} />
      </div>

      <div className="flex flex-col gap-2.5 rounded-xl border bg-card p-2.5 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full max-w-sm">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={d("searchPlaceholder")} aria-label={d("search")} className="pl-8" data-testid="supplier-search" />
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
            <table className="w-full min-w-[60rem] text-sm">
              <thead className="border-b text-muted-foreground">
                <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
                  <th className="text-left">#</th>
                  <th className="text-left">{d("col.supplier")}</th>
                  <th className="text-left">{d("col.type")}</th>
                  <th className="text-left">{d("col.family")}</th>
                  <th className="text-left">{d("col.terms")}</th>
                  <th className="text-right">{d("col.refs")}</th>
                  <th className="text-right">
                    {d("col.revenue")}
                    <ExampleTag />
                  </th>
                  <th className="text-right">{d("col.sellThrough")}</th>
                  <th className="text-right">{d("col.margin")}</th>
                  <th className="text-right">{d("col.rate")}</th>
                  <th className="text-right">{d("col.notes")}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((s, i) => {
                  const f = periodFigures(s, days);
                  const st = sellThrough(s);
                  return (
                    <tr key={s.id} tabIndex={0} onClick={open(s)} onKeyDown={key(s)} className="cursor-pointer border-b last:border-0 hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none" data-supplier={s.code}>
                      <td className="px-2 py-2">
                        {i < 3 ? <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-gold-strong">{i + 1}</span> : <span className="text-muted-foreground">{i + 1}</span>}
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex items-center gap-2.5">
                          <Initials supplier={s} />
                          <div className="min-w-0">
                            <b className="block truncate">{s.name}</b>
                            <span className="text-xs text-muted-foreground">{s.code}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2">
                        <TypePill mode={s.mode} />
                      </td>
                      <td className="px-2 py-2">{s.family || "—"}</td>
                      <td className="px-2 py-2">{terms(s)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{s.refs}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{units(f.revenue)}</td>
                      <td className={`px-2 py-2 text-right tabular-nums ${s.refs && st < LOW_SELL_THROUGH ? "text-amber-strong" : ""}`}>{s.refs ? `${st} %` : "—"}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{units(f.margin)}</td>
                      <td className={`px-2 py-2 text-right tabular-nums ${s.refs && f.rate < LOW_MARGIN_RATE ? "font-semibold text-red-strong" : ""}`}>{s.refs ? `${f.rate} %` : "—"}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{s.deliveryNotes}</td>
                    </tr>
                  );
                })}
                {!list.length && (
                  <tr>
                    <td colSpan={11} className="px-2 py-6 text-center text-muted-foreground">
                      {d("empty")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-2.5" data-testid="supplier-mosaic">
            {list.map((s) => {
              const rate = marginOnCost(s);
              return (
                <li key={s.id}>
                  <button type="button" onClick={open(s)} className="flex h-full w-full flex-col items-start gap-1.5 rounded-xl border p-3 text-left text-sm hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                    <Initials supplier={s} />
                    <b className="truncate">{s.name}</b>
                    <TypePill mode={s.mode} />
                    <span className="text-muted-foreground">{s.family || "—"}</span>
                    <span>
                      {d("marginRate")} <b className={s.refs && rate < LOW_MARGIN_RATE ? "text-red-strong" : ""}>{s.refs ? `${rate} %` : "—"}</b>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {archived.length > 0 && (
        <details className="rounded-xl border bg-card p-3 text-sm shadow-card" data-testid="supplier-archived">
          <summary className="cursor-pointer font-medium">{d("archived", { count: archived.length })}</summary>
          <ul className="mt-2 flex flex-col gap-1">
            {archived.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={open(s)} className="text-primary hover:underline">
                  {s.name}
                </button>{" "}
                <span className="text-muted-foreground">
                  · {s.code}
                  {s.archiveReason ? ` · ${s.archiveReason}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="text-sm text-muted-foreground">{d("legend", { rate: LOW_MARGIN_RATE })}</p>
    </div>
  );
}
