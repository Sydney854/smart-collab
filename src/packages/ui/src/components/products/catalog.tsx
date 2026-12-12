"use client";

import { type ColumnDef, flexRender, getCoreRowModel, getPaginationRowModel, useReactTable } from "@tanstack/react-table";
import { ArrowUpDownIcon, EllipsisVerticalIcon, LayoutGridIcon, PackageIcon, SearchIcon, TableIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  type CatalogFilters,
  type Product,
  type ProductSort,
  ROTATIONS,
  SORTS,
  type SavedView,
  availableViews,
  marginOf,
  siteStock,
  stockStatus,
  unique,
} from "../../lib/products";
import { StatusBadge } from "../StatusBadge";
import { Button } from "../ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { AbcPill, ProductThumb, RotationPill, money, units } from "./parts";

const ALL = "__all";

/**
 * Filtres du catalogue (communs aux 2 présentations) : vues enregistrées avec compteurs,
 * recherche, famille, sous-famille (une fois la famille choisie), rotation, bon de livraison.
 */
export function CatalogFilterBar({
  products,
  filters,
  onChange,
  count,
  deliveryNotes,
}: {
  products: Product[];
  filters: CatalogFilters;
  onChange: (f: CatalogFilters) => void;
  count: number;
  deliveryNotes: { ref: string; date: string; ids: number[] }[];
}) {
  const t = useTranslations("ui.products");
  const views = useMemo(() => availableViews(products), [products]);
  const families = useMemo(() => unique(products.map((p) => p.family)), [products]);
  const subFamilies = useMemo(() => unique(products.filter((p) => p.family === filters.family).map((p) => p.subFamily)), [products, filters.family]);
  const set = (patch: Partial<CatalogFilters>) => onChange({ ...filters, ...patch });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={filters.view} onValueChange={(v) => set({ view: v as SavedView })}>
          <SelectTrigger size="sm" aria-label={t("filters.view")} className="min-w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {views.map(({ view, count: n }) => (
              <SelectItem key={view} value={view}>
                {t(`views.${view}`)} ({n})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative min-w-0 flex-1 basis-56 sm:max-w-72">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={filters.query} onChange={(e) => set({ query: e.target.value })} placeholder={t("filters.search")} aria-label={t("filters.search")} className="h-8 pl-8" />
        </div>
        <Select value={filters.family || ALL} onValueChange={(v) => set({ family: v === ALL ? "" : v, subFamily: "" })}>
          <SelectTrigger size="sm" aria-label={t("filters.family")} className="min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("filters.allFamilies")}</SelectItem>
            {families.map((f) => (
              <SelectItem key={f} value={f}>
                {f}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {filters.family && (
          <Select value={filters.subFamily || ALL} onValueChange={(v) => set({ subFamily: v === ALL ? "" : v })}>
            <SelectTrigger size="sm" aria-label={t("filters.subFamily")} className="min-w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("filters.allSubFamilies")}</SelectItem>
              {subFamilies.map((f) => (
                <SelectItem key={f} value={f}>
                  {f}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select value={filters.rotation || ALL} onValueChange={(v) => set({ rotation: v === ALL ? "" : (v as CatalogFilters["rotation"]) })}>
          <SelectTrigger size="sm" aria-label={t("filters.rotation")} className="min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>
              {t("filters.allRotations")} ({products.length})
            </SelectItem>
            {ROTATIONS.map((r) => (
              <SelectItem key={r} value={r}>
                {t(`rotation.${r}`)} ({products.filter((p) => p.rotation === r).length})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground" data-testid="catalog-count">
          {t("references", { count })}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={filters.deliveryNote || ALL} onValueChange={(v) => set({ deliveryNote: v === ALL ? "" : v })}>
          <SelectTrigger size="sm" aria-label={t("filters.deliveryNote")} className="min-w-52">
            <PackageIcon className="size-4 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("filters.deliveryNote")}</SelectItem>
            {deliveryNotes.map((n) => (
              <SelectItem key={n.ref} value={n.ref}>
                {n.ref} · {n.date.split("-").reverse().join("/")} ({n.ids.length})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

/** Bandeau du filtre venu de la vue d'ensemble */
export function DrillBanner({ label, count, onClear }: { label: string; count: number; onClear: () => void }) {
  const t = useTranslations("ui.products");
  return (
    <div role="status" data-testid="drill-banner" className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-sm">
      <span>
        {t("drill.banner")} — <b>{label}</b> · {t("drill.count", { count })}
      </span>
      <span className="flex-1" />
      <Button size="sm" variant="outline" onClick={onClear}>
        <XIcon />
        {t("drill.clear")}
      </Button>
    </div>
  );
}

/** Tri et bascule Tableau / Mosaïque (2ᵉ ligne de la présentation A) */
export function CatalogToolbar({ sort, onSort, mode, onMode }: { sort: ProductSort; onSort: (s: ProductSort) => void; mode?: "table" | "mosaic"; onMode?: (m: "table" | "mosaic") => void }) {
  const t = useTranslations("ui.products");
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline">
            <ArrowUpDownIcon />
            {t("sort.label")} : {t(`sort.${sort}`)}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel>{t("sort.label")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={sort} onValueChange={(v) => onSort(v as ProductSort)}>
            {SORTS.map((s) => (
              <DropdownMenuRadioItem key={s} value={s}>
                {t(`sort.${s}`)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {mode && onMode && (
        <ToggleGroup type="single" variant="outline" size="sm" value={mode} onValueChange={(v) => v && onMode(v as "table" | "mosaic")} aria-label={t("display")}>
          <ToggleGroupItem value="table" aria-label={t("table")}>
            <TableIcon />
            <span className="hidden sm:inline">{t("table")}</span>
          </ToggleGroupItem>
          <ToggleGroupItem value="mosaic" aria-label={t("mosaic")}>
            <LayoutGridIcon />
            <span className="hidden sm:inline">{t("mosaic")}</span>
          </ToggleGroupItem>
        </ToggleGroup>
      )}
    </div>
  );
}

/** Bulle d'information au survol d'un produit (prix, marge, stock et ventes par site, rotation, déclinaisons) */
export function ProductBubble({ product: p, sites }: { product: Product; sites: string[] }) {
  const t = useTranslations("ui.products");
  const m = marginOf(p.purchase, p.sale);
  const row = (label: string, value: string, tone = "") => (
    <div className="flex justify-between gap-6">
      <span className="text-muted-foreground">{label}</span>
      <b className={`tabular-nums ${tone}`}>{value}</b>
    </div>
  );
  const head = (label: string) => <div className="mt-2 mb-0.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{label}</div>;
  return (
    <div className="w-64 text-xs" data-testid="product-bubble">
      <div className="font-semibold text-sm">{p.name}</div>
      <div className="mb-1 text-muted-foreground">
        {p.family} · {p.subFamily}
      </div>
      {head(t("bubble.prices"))}
      {row(t("purchasePrice"), money(p.purchase))}
      {row(t("salePrice"), money(p.sale))}
      {row(t("bubble.margin"), `${money(m.unit)} · ${m.rate} %`, m.unit < 0 ? "text-red-strong" : "text-green-strong")}
      {head(t("bubble.stockBySite"))}
      {sites.map((s, i) => row(s, t("unitsShort", { n: p.stock[i] }), p.stock[i] <= 0 ? "text-red-strong" : ""))}
      {row(t("total"), t("unitsShort", { n: p.stock.reduce((a, b) => a + b, 0) }))}
      {head(t("bubble.receivedSold"))}
      {sites.map((s, i) => (p.received[i] ? row(s, `${p.received[i]} / ${p.sold[i]}`) : null))}
      {row(t("filters.rotation"), `${t(`rotation.${p.rotation}`)} · ${p.rotationRate} %`)}
      {p.variants.length > 0 && (
        <>
          {head(t("bubble.variants"))}
          <div className="flex gap-1">
            {p.variants.map((v) => (
              <span key={v} className="rounded-full bg-blue-l px-2 py-0.5 text-blue">
                {v}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function WithBubble({ product, sites, children }: { product: Product; sites: string[]; children: React.ReactElement }) {
  return (
    <Tooltip delayDuration={350}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" align="start" className="max-w-none border bg-popover p-3 text-popover-foreground shadow-lg [&>span:last-child]:hidden">
        <ProductBubble product={product} sites={sites} />
      </TooltipContent>
    </Tooltip>
  );
}

/** Mosaïque de produits (cartes) avec bulle au survol */
export function ProductMosaic({ products, site, sites, onOpen }: { products: Product[]; site: number; sites: string[]; onOpen: (p: Product) => void }) {
  const t = useTranslations("ui.products");
  if (!products.length) return <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t("empty")}</p>;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]" aria-label={t("mosaic")}>
      {products.map((p) => {
        const s = siteStock(p, site);
        return (
          <li key={p.id}>
            <WithBubble product={p} sites={sites}>
              <button
                type="button"
                onClick={() => onOpen(p)}
                data-product={p.code}
                className="flex h-full w-full flex-col overflow-hidden rounded-xl border bg-card text-left shadow-card transition-shadow hover:ring-2 hover:ring-primary/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="relative block aspect-[4/3]">
                  <ProductThumb product={p} size="fill" />
                  <span className="absolute top-2 left-2">
                    <AbcPill abc={p.abc} />
                  </span>
                  <span className="absolute top-2 right-2">
                    <RotationPill rotation={p.rotation} />
                  </span>
                </span>
                <span className="flex flex-1 flex-col gap-0.5 p-3">
                  <span className="line-clamp-2 text-sm font-semibold">{p.name}</span>
                  <span className="text-xs text-muted-foreground">{p.subFamily}</span>
                  <span className="mt-1 text-base font-bold tabular-nums">{money(p.sale)}</span>
                  <span className={`mt-auto flex justify-between pt-1 text-xs ${s <= 0 ? "text-red-strong" : "text-muted-foreground"}`}>
                    <span>{t("stockOf", { site: site < 0 ? t("allSitesShort") : sites[site] })}</span>
                    <b className="tabular-nums">{t("unitsShort", { n: s })}</b>
                  </span>
                </span>
              </button>
            </WithBubble>
          </li>
        );
      })}
    </ul>
  );
}

/** Tableau des produits (présentation A) : 10 par page, clic sur une ligne = fiche */
export function ProductTable({ products, site, sites, onOpen }: { products: Product[]; site: number; sites: string[]; onOpen: (p: Product) => void }) {
  const t = useTranslations("ui.products");
  const columns = useMemo<ColumnDef<Product>[]>(
    () => [
      { id: "code", header: t("columns.code"), cell: ({ row }) => <span className="text-muted-foreground tabular-nums">{row.original.code}</span> },
      {
        id: "product",
        header: t("columns.product"),
        cell: ({ row }) => (
          <WithBubble product={row.original} sites={sites}>
            <span className="flex items-center gap-2.5">
              <ProductThumb product={row.original} size="sm" />
              <span className="font-medium">{row.original.name}</span>
            </span>
          </WithBubble>
        ),
      },
      { id: "category", header: t("columns.category"), cell: ({ row }) => row.original.family },
      { id: "qty", header: t("columns.qty"), cell: ({ row }) => <span className="block text-right tabular-nums">{units(siteStock(row.original, site))}</span> },
      { id: "status", header: t("columns.status"), cell: ({ row }) => <StatusBadge status={stockStatus(row.original, site)} /> },
      { id: "sale", header: t("columns.sale"), cell: ({ row }) => <span className="block text-right tabular-nums">{money(row.original.sale)}</span> },
      { id: "purchase", header: t("columns.purchase"), cell: ({ row }) => <span className="block text-right tabular-nums">{money(row.original.purchase)}</span> },
      {
        id: "action",
        header: () => <span className="sr-only">{t("columns.action")}</span>,
        cell: ({ row }) => (
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={t("columns.actionFor", { name: row.original.name })}
            onClick={(e) => {
              e.stopPropagation();
              onOpen(row.original);
            }}
          >
            <EllipsisVerticalIcon />
          </Button>
        ),
      },
    ],
    [t, site, sites, onOpen],
  );
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({ data: products, columns, getCoreRowModel: getCoreRowModel(), getPaginationRowModel: getPaginationRowModel(), initialState: { pagination: { pageSize: 10 } }, autoResetPageIndex: true });
  if (!products.length) return <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t("empty")}</p>;
  const { pageIndex } = table.getState().pagination;
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-card">
      <div className="overflow-x-auto">
        <Table aria-label={t("table")}>
          <TableHeader>
            {table.getHeaderGroups().map((g) => (
              <TableRow key={g.id}>
                {g.headers.map((h) => (
                  <TableHead key={h.id}>{flexRender(h.column.columnDef.header, h.getContext())}</TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((r) => (
              <TableRow key={r.id} className="cursor-pointer" data-product={r.original.code} onClick={() => onOpen(r.original)}>
                {r.getVisibleCells().map((c) => (
                  <TableCell key={c.id}>{flexRender(c.column.columnDef.cell, c.getContext())}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-between gap-2 border-t px-3 py-2 text-sm text-muted-foreground">
        <span>{t("pager", { page: pageIndex + 1, pages: table.getPageCount(), count: products.length })}</span>
        <span className="flex gap-1">
          <Button size="sm" variant="outline" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
            {t("previous")}
          </Button>
          <Button size="sm" variant="outline" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
            {t("next")}
          </Button>
        </span>
      </div>
    </div>
  );
}

