"use client";

import { AlertTriangleIcon, ArrowDownIcon, BadgeCheckIcon, BoxIcon, ClipboardListIcon, CoinsIcon, PackageXIcon, PercentIcon, ShoppingCartIcon, TagIcon, TrophyIcon, TrendingUpIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useCallback, useMemo, useState } from "react";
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
} from "../../lib/products";
import { KpiCard } from "../KpiCard";
import { Button } from "../ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import { AbcMatrix, HBarChart, RingChart } from "./charts";
import { AbcPill, ProductThumb, RotationPill, money, units } from "./parts";

/** Demande d'ouverture du catalogue filtré (libellé affiché dans le bandeau « Retirer le filtre ») */
export type DrillRequest = { filter: DrillFilter; label: string };

const compact = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(".", ",")} M` : n >= 1000 ? `${Math.round(n / 1000)} k` : String(Math.round(n)));

/**
 * Vue d'ensemble (écran universel, identique dans A et D) : 6 chiffres clés, santé du stock, analyses.
 * Tout est cliquable et ouvre le catalogue filtré.
 */
export function ProductsOverview({ products, sites, onDrill, onOpen }: { products: Product[]; sites: string[]; onDrill: (d: DrillRequest) => void; onOpen: (p: Product) => void }) {
  const t = useTranslations("ui.products");
  const o = useTranslations("ui.products.overview");
  const kpis = useMemo(() => overviewKpis(products), [products]);
  const health = useMemo(() => stockHealth(products), [products]);
  const [best, setBest] = useState<"week" | "month">("week");
  const [axis, setAxis] = useState<DistributionAxis>(() => (hasGenres(products) ? "genre" : "family"));
  const [cell, setCell] = useState<[AbcClass, Rotation] | null>(null);
  const matrix = useMemo(() => abcRotationMatrix(products), [products]);
  const dist = useMemo(() => stockDistribution(products, axis), [products, axis]);
  const totalValue = dist.reduce((a, b) => a + b.value, 0);
  const rot = useMemo(() => rotationSplit(products), [products]);
  const slow = useMemo(() => products.filter((p) => p.rotation === "slow").sort((a, b) => a.rotationRate - b.rotationRate), [products]);
  const byFamily = useMemo(() => profitability(products, "family"), [products]);
  const bySupplier = useMemo(() => profitability(products, "supplier"), [products]);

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

  const kpi = (label: string, value: string, hint: string, icon: ReactNode, tone: "gold" | "green" | "blue" | "amber" | "purple" | "teal", drill?: DrillRequest) => (
    <KpiCard label={label} value={value} hint={hint} icon={icon} tone={tone} onClick={drill ? () => onDrill(drill) : undefined} />
  );

  const action = (icon: ReactNode, tone: string, title: string, n: number, cta: string, drill: DrillRequest | null) => (
    <div className="flex flex-col gap-2 rounded-xl border bg-card p-3">
      <div className="flex items-center gap-2">
        <span className={`flex size-8 items-center justify-center rounded-lg [&_svg]:size-4 ${tone}`}>{icon}</span>
        <span className="text-sm font-medium">{title}</span>
        <b className="ml-auto text-lg tabular-nums">{n}</b>
      </div>
      <Button size="sm" variant="outline" onClick={() => drill && onDrill(drill)} disabled={!drill} title={drill ? undefined : t("later")}>
        {cta}
      </Button>
    </div>
  );

  const rentTable = (rows: ReturnType<typeof profitability>, key: "family" | "supplier") => (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{key === "family" ? t("fields.category") : t("fields.supplier")}</TableHead>
            <TableHead className="text-right">{o("revenue")}</TableHead>
            <TableHead className="text-right">{o("marginHt")}</TableHead>
            <TableHead className="text-right">{o("rate")}</TableHead>
            <TableHead className="text-right">{o("products")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow
              key={r.name}
              className="cursor-pointer"
              tabIndex={0}
              onClick={() => onDrill({ filter: { [key]: r.name }, label: `${key === "family" ? t("fields.category") : t("fields.supplier")} : ${r.name}` })}
              onKeyDown={(e) => e.key === "Enter" && onDrill({ filter: { [key]: r.name }, label: `${key === "family" ? t("fields.category") : t("fields.supplier")} : ${r.name}` })}
            >
              <TableCell className="font-medium">{key === "supplier" ? t("fictitious", { name: r.name }) : r.name}</TableCell>
              <TableCell className="text-right tabular-nums">{compact(r.revenue)}</TableCell>
              <TableCell className="text-right tabular-nums">{compact(r.margin)}</TableCell>
              <TableCell className={`text-right tabular-nums ${r.rate < 0 ? "text-red-strong" : ""}`}>{r.rate} %</TableCell>
              <TableCell className="text-right tabular-nums">{r.count}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  const cellProducts = cell ? matrix[cell[0]][cell[1]] : [];
  return (
    <div className="flex flex-col gap-4" data-testid="products-overview">
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {kpi(o("kpi.revenue"), money(kpis.revenue), o("kpi.revenueHint"), <CoinsIcon />, "green")}
        {kpi(o("kpi.margin"), money(kpis.margin), o("kpi.marginHint", { rate: kpis.marginRate }), <PercentIcon />, "teal")}
        {kpi(o("kpi.sold"), units(kpis.soldProducts), o("kpi.soldHint", { total: kpis.total }), <ShoppingCartIcon />, "blue")}
        {kpi(o("kpi.classified"), `${kpis.classifiedRate} %`, o("kpi.classifiedHint"), <BadgeCheckIcon />, "purple")}
        {kpi(o("kpi.classA"), units(kpis.classA), o("kpi.classAHint"), <TrophyIcon />, "gold", { filter: { abc: "A" }, label: t("classLabel", { abc: "A" }) })}
        {kpi(o("kpi.units"), units(kpis.units), o("kpi.unitsHint"), <BoxIcon />, "amber")}
      </div>

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle>{o("health.title")}</CardTitle>
          <CardDescription>{o("health.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 xl:grid-cols-[14rem_1fr_1.2fr]">
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl bg-muted/40 p-4" data-testid="health-score">
            <div className="relative flex size-28 items-center justify-center rounded-full" style={{ background: `conic-gradient(var(--color-green) ${health.score * 3.6}deg, var(--color-muted) 0)` }}>
              <span className="flex size-22 flex-col items-center justify-center rounded-full bg-card">
                <b className="text-3xl tabular-nums">{health.score}</b>
                <span className="text-xs text-muted-foreground">/ 100</span>
              </span>
            </div>
            <div className="flex flex-wrap justify-center gap-1 text-[11px]">
              <span className="rounded-full bg-red-l px-2 py-0.5 text-red-strong">{o("health.outOfStock", { n: health.outOfStock })}</span>
              <span className="rounded-full bg-amber-l px-2 py-0.5 text-amber">{o("health.low", { n: health.low })}</span>
              <span className="rounded-full bg-muted px-2 py-0.5">{o("health.dormant", { n: health.dormant })}</span>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {action(<PackageXIcon />, "bg-red-l text-red-strong", o("health.cards.outOfStock"), health.outOfStock, o("health.cards.order"), { filter: { status: "outOfStock" }, label: o("health.cards.outOfStock") })}
            {action(<AlertTriangleIcon />, "bg-amber-l text-amber", o("health.cards.low"), health.low, o("health.cards.prepare"), { filter: { status: "lowStock" }, label: o("health.cards.low") })}
            {action(<ArrowDownIcon />, "bg-muted text-ink-2", o("health.cards.dormant"), health.dormant, o("health.cards.promo"), { filter: { status: "dormant" }, label: o("health.cards.dormant") })}
            {action(<ClipboardListIcon />, "bg-blue-l text-blue", o("health.cards.counts"), health.lateCounts, o("health.cards.inventory"), null)}
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <TrendingUpIcon className="size-4 text-muted-foreground" />
              <span className="text-sm font-semibold">{o("best.title")}</span>
              <ToggleGroup type="single" size="sm" variant="outline" className="ml-auto" value={best} onValueChange={(v) => v && setBest(v as "week" | "month")}>
                <ToggleGroupItem value="week">{o("best.week")}</ToggleGroupItem>
                <ToggleGroupItem value="month">{o("best.month")}</ToggleGroupItem>
              </ToggleGroup>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2">
              {bestSellers(products, best).map(({ product: p, units: n }) => (
                <li key={p.id}>
                  <button type="button" onClick={() => onOpen(p)} className="flex w-full items-center gap-2 rounded-lg border p-2 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                    <ProductThumb product={p} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{p.name}</span>
                      <span className="text-xs text-muted-foreground">{o("best.units", { n })}</span>
                    </span>
                    <AbcPill abc={p.abc} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      <h3 className="mt-2 text-base font-semibold">{o("analyses")}</h3>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>{o("distribution.title")}</CardTitle>
            <CardDescription>{o("distribution.description", { value: money(totalValue) })}</CardDescription>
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
              <HBarChart rows={dist.map((d) => ({ key: d.key, label: d.key, value: d.value }))} format={compact} onSelect={onDist} />
            ) : (
              <RingChart rows={dist.map((d) => ({ key: d.key, label: distLabel(d.key), value: d.value }))} total={compact(totalValue)} unit="FCFA" onSelect={onDist} ariaLabel={o("distribution.title")} />
            )}
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>{o("rotation.title")}</CardTitle>
            <CardDescription>{o("rotation.description")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <RingChart rows={rot.map((r) => ({ key: r.rotation, label: t(`rotation.${r.rotation}`), value: r.count }))} total={String(products.length)} unit={o("products")} onSelect={onRot} ariaLabel={o("rotation.title")} />
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">{o("rotation.slowest")}</span>
              {slow.slice(0, 3).map((p) => (
                <button key={p.id} type="button" onClick={() => onOpen(p)} className="flex items-center gap-2 rounded-lg border p-2 text-left text-sm hover:bg-muted">
                  <ProductThumb product={p} size="sm" />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="text-xs text-red-strong tabular-nums">{p.rotationRate} %</span>
                </button>
              ))}
              <Button size="sm" variant="link" className="justify-start px-0" onClick={() => onRot("slow")}>
                {o("rotation.seeAll", { n: slow.length })}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>{o("profit.byFamily")}</CardTitle>
            <CardDescription>{o("profit.hint")}</CardDescription>
          </CardHeader>
          <CardContent>{rentTable(byFamily, "family")}</CardContent>
        </Card>
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>{o("profit.bySupplier")}</CardTitle>
            <CardDescription>{o("profit.hint")}</CardDescription>
          </CardHeader>
          <CardContent>{rentTable(bySupplier, "supplier")}</CardContent>
        </Card>

        <Card className="shadow-card xl:col-span-2">
          <CardHeader>
            <CardTitle>{t("matrix.title")}</CardTitle>
            <CardDescription>{t("matrix.description")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 lg:grid-cols-[minmax(0,26rem)_1fr]">
            <AbcMatrix matrix={matrix} selected={cell} onSelect={setCell} />
            <div className="flex flex-col gap-2" data-testid="matrix-drill">
              {cell ? (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <AbcPill abc={cell[0]} long />
                    <RotationPill rotation={cell[1]} />
                    <span className="text-muted-foreground">{t("references", { count: cellProducts.length })}</span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="ml-auto"
                      onClick={() => onDrill({ filter: { abc: cell[0], rotation: cell[1] }, label: `${t("classLabel", { abc: cell[0] })} · ${t(`rotation.${cell[1]}`)}` })}
                    >
                      <TagIcon />
                      {o("openInCatalog")}
                    </Button>
                  </div>
                  <ul className="flex max-h-56 flex-col gap-1 overflow-auto">
                    {cellProducts.map((p) => (
                      <li key={p.id}>
                        <button type="button" onClick={() => onOpen(p)} className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm hover:bg-muted">
                          <span className="text-muted-foreground tabular-nums">{p.code}</span>
                          <span className="min-w-0 flex-1 truncate">{p.name}</span>
                          <span className="tabular-nums">{money(p.revenue)}</span>
                        </button>
                      </li>
                    ))}
                    {!cellProducts.length && <li className="text-sm text-muted-foreground">{t("empty")}</li>}
                  </ul>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">{t("matrix.pick")}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
