"use client";

import { ArrowDownIcon, ArrowUpDownIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import {
  type AbcClass,
  type DistributionAxis,
  type DrillFilter,
  type Genre,
  type Product,
  type Rotation,
  abcRotationMatrix,
  bestSellers,
  hasGenres,
  overviewKpis,
  profitability,
  rotationSplit,
  stockDistribution,
  stockHealth,
  totalStock,
} from "../../lib/products";
import { Button } from "../ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import { AbcMatrix, HBarChart, RingChart } from "./charts";
import { ProductThumb, RotationPill, money, units, useProductsData } from "./parts";

/** Demande d'ouverture du catalogue filtré (libellé affiché dans le bandeau « Retirer le filtre ») */
export type DrillRequest = { filter: DrillFilter; label: string };

/** Montant court de la maquette : « 10,1 M » au-delà du million, sinon le nombre entier groupé */
const compact = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(".", ",")} M` : units(Math.round(n)));

type RentSort = { key: "name" | "revenue"; dir: "asc" | "desc" };

/**
 * Vue d'ensemble (maquette du 8e tour validée le 13/12/2026) : 6 chiffres clés sur une ligne, santé du stock
 * (score, 4 actions), les plus vendus, puis les analyses. Tout est cliquable et ouvre le catalogue filtré ou la fiche.
 */
export function ProductsOverview({
  products,
  sites,
  onDrill,
  onOpen,
  lateCounts = 2,
}: {
  products: Product[];
  sites: string[];
  onDrill: (d: DrillRequest) => void;
  onOpen: (p: Product) => void;
  /** Comptages en retard : exemple fixe en démonstration, 0 sur les vraies données (inventaires au lot 4) */
  lateCounts?: number;
}) {
  const t = useTranslations("ui.products");
  const { demo, costHidden } = useProductsData();
  const o = useTranslations("ui.products.overview");
  const kpis = useMemo(() => overviewKpis(products), [products]);
  const health = useMemo(() => stockHealth(products, lateCounts), [products, lateCounts]);
  const [best, setBest] = useState<"week" | "month">("week");
  const [axis, setAxis] = useState<DistributionAxis>(() => (hasGenres(products) ? "genre" : "family"));
  const [cell, setCell] = useState<[AbcClass, Rotation] | null>(null);
  const [rentSort, setRentSort] = useState<Record<"family" | "supplier", RentSort>>({ family: { key: "revenue", dir: "desc" }, supplier: { key: "revenue", dir: "desc" } });
  const matrix = useMemo(() => abcRotationMatrix(products), [products]);
  const dist = useMemo(() => stockDistribution(products, axis, sites), [products, axis, sites]);
  const totalValue = dist.reduce((a, b) => a + b.value, 0);
  const rot = useMemo(() => rotationSplit(products), [products]);
  const slow = useMemo(() => products.filter((p) => p.rotation === "slow").sort((a, b) => a.rotationRate - b.rotationRate), [products]);
  const dormantValue = useMemo(() => slow.reduce((a, p) => a + Math.max(0, totalStock(p)) * p.purchase, 0), [slow]);
  const byFamily = useMemo(() => profitability(products, "family"), [products]);
  const bySupplier = useMemo(() => profitability(products, "supplier"), [products]);
  const points = [health.outOfStock, health.low, health.overstock, health.dormant].filter(Boolean).length;

  const distLabel = (key: string) => (axis === "genre" ? t(`genre.${key as Genre}`) : key);
  const onDist = useCallback(
    (key: string) => {
      if (axis === "genre") onDrill({ filter: { genre: key as Genre }, label: `${t("fields.genre")} : ${t(`genre.${key as Genre}`)}` });
      else if (axis === "family") onDrill({ filter: { family: key }, label: `${t("fields.category")} : ${key}` });
      else onDrill({ filter: { site: sites.indexOf(key) }, label: `${t("site")} : ${key}` });
    },
    [axis, onDrill, sites, t],
  );
  const onRot = useCallback((key: string) => onDrill({ filter: { rotation: key as Rotation }, label: `${t("filters.rotation")} : ${t(`rotation.${key as Rotation}`)}` }), [onDrill, t]);

  const kpi = (label: string, value: string, hint: string, good?: boolean, drill?: DrillRequest) => {
    const inner = (
      <>
        <span className="text-sm text-muted-foreground">{label}</span>
        <b className="truncate text-2xl leading-tight font-bold tabular-nums">{value}</b>
        <span className={`text-xs font-medium ${good ? "text-green-strong" : "text-muted-foreground"}`}>{hint}</span>
      </>
    );
    const cls = "flex min-w-0 flex-col gap-1 rounded-xl border bg-card p-3.5 text-left shadow-card";
    return drill ? (
      <button type="button" onClick={() => onDrill(drill)} className={`${cls} hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none`} data-kpi={label}>
        {inner}
      </button>
    ) : (
      <div className={cls} data-kpi={label}>
        {inner}
      </div>
    );
  };

  const action = (n: number, tone: string, title: string, hint: string, cta: string, drill: DrillRequest | null) => (
    <div className="flex flex-col items-start gap-1 rounded-xl border bg-card p-4 shadow-card" data-health-action={title}>
      <b className={`text-3xl leading-none font-bold tabular-nums ${tone}`}>{n}</b>
      <strong className="mt-1 text-base">{title}</strong>
      <span className="text-sm text-muted-foreground">{hint}</span>
      {drill ? (
        <Button size="sm" variant="outline" className="mt-2" onClick={() => onDrill(drill)}>
          {cta}
          <ChevronRightIcon />
        </Button>
      ) : (
        // Action pas encore prête (inventaire) : visible mais grisée (retour du 13/12/2026)
        <span className="mt-2 flex flex-col items-start gap-1" title={o("health.cards.soon")}>
          <Button size="sm" variant="outline" disabled data-testid="health-cta-soon">
            {cta}
            <ChevronRightIcon />
          </Button>
          {/* Écrit sous le bouton : lisible aussi sur téléphone (pas seulement au survol) */}
          <span className="text-xs text-muted-foreground">{o("health.cards.soon")}</span>
        </span>
      )}
    </div>
  );

  const rentTable = (all: ReturnType<typeof profitability>, key: "family" | "supplier") => {
    const sort = rentSort[key];
    const rows = [...all].sort((a, b) => {
      const d = sort.key === "name" ? a.name.localeCompare(b.name) : a.revenue - b.revenue;
      return sort.dir === "asc" ? d : -d;
    });
    const header = (k: RentSort["key"], label: string, right?: boolean) => {
      const on = sort.key === k;
      return (
        <TableHead className={right ? "text-right" : ""} aria-sort={on ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
          <button
            type="button"
            className={`inline-flex items-center gap-1 font-semibold hover:text-foreground ${right ? "flex-row-reverse" : ""}`}
            onClick={() => setRentSort((s) => ({ ...s, [key]: { key: k, dir: on && sort.dir === "desc" ? "asc" : on ? "desc" : k === "name" ? "asc" : "desc" } }))}
            data-rent-sort={k}
          >
            {label}
            {on ? <ArrowDownIcon className={`size-3.5 ${sort.dir === "asc" ? "rotate-180" : ""}`} /> : <ArrowUpDownIcon className="size-3.5 opacity-50" />}
          </button>
        </TableHead>
      );
    };
    const label = key === "family" ? t("fields.category") : t("fields.supplier");
    return (
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {header("name", label)}
              {header("revenue", o("revenue"), true)}
              {!costHidden && <TableHead className="text-right">{o("marginHt")}</TableHead>}
              {!costHidden && <TableHead className="text-right">{o("rate")}</TableHead>}
              <TableHead className="text-right">{o("productsCol")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const go = () => onDrill({ filter: { [key]: r.name }, label: `${label} : ${r.name}` });
              return (
                <TableRow key={r.name} className="cursor-pointer" tabIndex={0} onClick={go} onKeyDown={(e) => e.key === "Enter" && go()} data-rent-row={r.name}>
                  <TableCell className="font-semibold">{key === "supplier" && demo ? t("fictitious", { name: r.name }) : r.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{compact(r.revenue)}</TableCell>
                  {!costHidden && <TableCell className="text-right tabular-nums">{compact(r.margin)}</TableCell>}
                  {!costHidden && <TableCell className={`text-right tabular-nums ${r.rate >= 50 ? "text-green-strong" : r.rate < 25 ? "text-red-strong" : ""}`}>{r.rate} %</TableCell>}
                  <TableCell className="text-right tabular-nums">{r.count}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    );
  };

  const cellProducts = cell ? matrix[cell[0]][cell[1]] : [];
  const section = (title: string, hint?: string) => (
    <h3 className="mt-2 flex flex-wrap items-baseline gap-x-2 text-lg font-semibold">
      {title}
      {hint && <span className="text-sm font-normal text-muted-foreground">{hint}</span>}
    </h3>
  );
  return (
    <div className="flex flex-col gap-4" data-testid="products-overview">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-3" data-testid="overview-kpis">
        {kpi(o("kpi.revenue"), `${compact(kpis.revenue)} FCFA`, o("kpi.revenueHint"))}
        {!costHidden && kpi(o("kpi.margin"), `${compact(kpis.margin)} FCFA`, o("kpi.marginHint", { rate: kpis.marginRate }), true)}
        {kpi(o("kpi.sold"), units(kpis.soldProducts), o("kpi.soldHint", { total: kpis.total }))}
        {kpi(o("kpi.classified"), `${kpis.classifiedRate} %`, o("kpi.classifiedHint"))}
        {kpi(o("kpi.classA"), units(kpis.classA), o("kpi.classAHint"), false, { filter: { abc: "A" }, label: t("classLabel", { abc: "A" }) })}
        {kpi(o("kpi.units"), units(kpis.units), o("kpi.unitsHint"))}
      </div>

      {section(o("health.title"))}
      <div className="flex flex-wrap items-center gap-6 rounded-xl border bg-card p-5 shadow-card" data-testid="health-score">
        <div className="relative flex size-32 shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(var(--color-green) ${health.score * 3.6}deg, var(--color-muted) 0)` }}>
          <span className="flex size-24 flex-col items-center justify-center rounded-full bg-card">
            <b className="text-3xl leading-none tabular-nums">{health.score}</b>
            <span className="text-sm text-muted-foreground">{o("health.of100")}</span>
          </span>
        </div>
        <div className="flex min-w-[14rem] flex-1 flex-col gap-2">
          <h4 className="text-lg font-semibold">{o("health.summary", { good: health.score >= 75 ? "yes" : "no", n: points })}</h4>
          <p className="text-sm text-muted-foreground">{o("health.explain")}</p>
          <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
            <span className="rounded-full bg-red-l px-2 py-0.5 text-red-strong">{o("health.outOfStock", { n: health.outOfStock })}</span>
            <span className="rounded-full bg-amber-l px-2 py-0.5 text-amber">{o("health.low", { n: health.low })}</span>
            <span className="rounded-full bg-blue-l px-2 py-0.5 text-blue" data-testid="health-overstock">{o("health.overstock", { n: health.overstock })}</span>
            <span className="rounded-full bg-blue-l px-2 py-0.5 text-blue">{o("health.dormant", { n: health.dormant })}</span>
          </div>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {action(health.outOfStock, "text-red-strong", o("health.cards.outOfStock"), o("health.cards.outOfStockHint"), o("health.cards.order"), { filter: { status: "outOfStock" }, label: o("health.cards.outOfStock") })}
        {action(health.low, "text-amber", o("health.cards.low"), o("health.cards.lowHint"), o("health.cards.prepare"), { filter: { status: "lowStock" }, label: o("health.cards.low") })}
        {action(health.overstock, "text-blue", o("health.cards.overstock"), o("health.cards.overstockHint"), o("health.cards.seeList"), { filter: { status: "overstock" }, label: o("health.cards.overstock") })}
        {action(health.dormant, "text-blue", o("health.cards.dormant"), o("health.cards.dormantHint", { value: costHidden ? "—" : money(dormantValue) }), o("health.cards.promo"), { filter: { status: "dormant" }, label: o("health.cards.dormant") })}
        {action(health.lateCounts, "text-selection", o("health.cards.counts"), o("health.cards.countsHint"), o("health.cards.inventory"), null)}
      </div>

      <Card className="shadow-card" data-testid="best-sellers">
        <CardHeader>
          <CardTitle>{o("best.title")}</CardTitle>
          <CardAction>
            <ToggleGroup type="single" size="sm" variant="outline" value={best} onValueChange={(v) => v && setBest(v as "week" | "month")}>
              <ToggleGroupItem value="week">{o("best.week")}</ToggleGroupItem>
              <ToggleGroupItem value="month">{o("best.month")}</ToggleGroupItem>
            </ToggleGroup>
          </CardAction>
        </CardHeader>
        <CardContent>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {bestSellers(products, best).map(({ product: p, units: n }) => (
              <li key={p.id}>
                <button type="button" onClick={() => onOpen(p)} className="flex w-full flex-col overflow-hidden rounded-xl border text-left hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" data-best={p.code}>
                  <span className="h-32 w-full">
                    <ProductThumb product={p} size="fill" />
                  </span>
                  <span className="flex flex-col gap-0.5 p-3">
                    <span className="truncate text-sm font-semibold">{p.name}</span>
                    <span className="text-xs text-muted-foreground">{o(best === "week" ? "best.unitsWeek" : "best.unitsMonth", { n, stock: totalStock(p) })}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {section(o("analyses"), o("analysesHint"))}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>{o("distribution.title")}</CardTitle>
            <CardDescription>{o("distribution.description", { value: money(totalValue), bar: axis === "family" ? "yes" : "no" })}</CardDescription>
            <CardAction>
              <ToggleGroup type="single" size="sm" variant="outline" value={axis} onValueChange={(v) => v && setAxis(v as DistributionAxis)} aria-label={o("distribution.axis")}>
                <ToggleGroupItem value="genre">{t("fields.genre")}</ToggleGroupItem>
                <ToggleGroupItem value="family">{t("fields.category")}</ToggleGroupItem>
                {sites.length > 1 && <ToggleGroupItem value="site">{t("site")}</ToggleGroupItem>}
              </ToggleGroup>
            </CardAction>
          </CardHeader>
          <CardContent>
            {axis === "family" ? (
              <HBarChart rows={[...dist].sort((a, b) => b.value - a.value).map((d) => ({ key: d.key, label: d.key, value: d.value }))} format={compact} onSelect={onDist} />
            ) : (
              <RingChart legend rows={dist.map((d) => ({ key: d.key, label: distLabel(d.key), value: d.value }))} total={compact(totalValue)} unit="FCFA" onSelect={onDist} ariaLabel={o("distribution.title")} />
            )}
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>{o("rotation.title")}</CardTitle>
            <CardDescription>{o("rotation.description")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <RingChart legend chips={false} rows={rot.map((r) => ({ key: r.rotation, label: t(`rotation.${r.rotation}`), value: r.count }))} total={String(products.length)} unit={o("products")} onSelect={onRot} ariaLabel={o("rotation.title")} />
            <div className="flex flex-col gap-1 border-t border-dashed pt-3" data-testid="slow-list">
              {slow.slice(0, 3).map((p) => (
                <button key={p.id} type="button" onClick={() => onOpen(p)} className="flex items-center gap-3 rounded-lg p-2 text-left text-sm hover:bg-muted">
                  <ProductThumb product={p} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="text-xs text-muted-foreground">{o("rotation.line", { rate: p.rotationRate, stock: totalStock(p) })}</span>
                  </span>
                  <RotationPill rotation={p.rotation} />
                </button>
              ))}
              <Button size="sm" variant="outline" className="mt-1 self-start" onClick={() => onRot("slow")}>
                {o("rotation.seeAll", { n: slow.length })}
                <ChevronRightIcon />
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>{o("profit.byFamily")}</CardTitle>
            <CardDescription>{o("profit.hintFamily")}</CardDescription>
          </CardHeader>
          <CardContent>{rentTable(byFamily, "family")}</CardContent>
        </Card>
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>{o("profit.bySupplier")}</CardTitle>
            <CardDescription>{o("profit.hintSupplier")}</CardDescription>
          </CardHeader>
          <CardContent>{rentTable(bySupplier, "supplier")}</CardContent>
        </Card>

        <Card className="shadow-card xl:col-span-2">
          <CardHeader>
            <CardTitle>{t("matrix.title")}</CardTitle>
            <CardDescription>{t("matrix.description")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <AbcMatrix matrix={matrix} selected={cell} onSelect={setCell} />
            {cell && (
              <div className="flex flex-col gap-2 border-t border-dashed pt-3" data-testid="matrix-drill">
                <div className="flex flex-wrap items-center gap-2">
                  <b className="text-sm">{t("matrix.selection", { abc: cell[0], rotation: t(`rotation.${cell[1]}`).toLowerCase(), count: cellProducts.length })}</b>
                  <Button
                    size="sm"
                    className="ml-auto rounded-full"
                    onClick={() => onDrill({ filter: { abc: cell[0], rotation: cell[1] }, label: `${t("classLabel", { abc: cell[0] })} · ${t(`rotation.${cell[1]}`)}` })}
                  >
                    {o("openInCatalog")}
                    <ChevronRightIcon />
                  </Button>
                </div>
                {cellProducts.length ? (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{o("product")}</TableHead>
                          <TableHead>{t("fields.category")}</TableHead>
                          <TableHead className="text-right">{o("revenue")}</TableHead>
                          <TableHead className="text-right">{o("soldPct")}</TableHead>
                          <TableHead className="text-right">{o("stock")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {cellProducts.map((p) => (
                          <TableRow key={p.id} className="cursor-pointer" tabIndex={0} onClick={() => onOpen(p)} onKeyDown={(e) => e.key === "Enter" && onOpen(p)} data-matrix-row={p.code}>
                            <TableCell>
                              <span className="flex items-center gap-3">
                                <ProductThumb product={p} size="sm" />
                                <span className="truncate">{p.name}</span>
                              </span>
                            </TableCell>
                            <TableCell>{p.family}</TableCell>
                            <TableCell className="text-right tabular-nums">{compact(p.revenue)}</TableCell>
                            <TableCell className="text-right tabular-nums">{p.rotationRate} %</TableCell>
                            <TableCell className="text-right tabular-nums">{totalStock(p)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">{t("matrix.empty")}</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
