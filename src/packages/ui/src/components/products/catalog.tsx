"use client";

import { type ColumnDef, flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import {
  ArchiveIcon,
  ArrowDownIcon,
  ArrowLeftRightIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  CheckIcon,
  DiffIcon,
  EllipsisVerticalIcon,
  EyeIcon,
  FileTextIcon,
  LayoutGridIcon,
  PencilIcon,
  SearchIcon,
  ShoppingCartIcon,
  TableIcon,
  TagIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";
import {
  type AdvancedSearch,
  type ColumnSort,
  type DeliveryNote,
  EMPTY_SEARCH,
  type Product,
  type ProductSort,
  SEARCH_SCOPES,
  SORTS,
  type SearchScope,
  type SortColumn,
  availableSearchTypes,
  marginOf,
  matchesSearch,
  scopeHasValues,
  scopeOptions,
  siteStock,
  stockStatus,
  totalStock,
} from "../../lib/products";
import { StatusBadge } from "../StatusBadge";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { AbcPill, Pill, ProductThumb, RotationPill, money, units, useProductsData } from "./parts";

/**
 * Barre du catalogue (8e tour) : une seule carte avec la recherche, « Recherche avancée » (pastille quand
 * une recherche est active), « Trier » (nouveautés / plus anciens), le nombre de produits et Tableau / Mosaïque.
 */
/** Libellé d'en-tête de chaque colonne triable */
const COLUMN_LABEL: Record<SortColumn, string> = { code: "code", name: "product", family: "category", qty: "qty", status: "status", sale: "sale" };

export function CatalogBar({
  query,
  onQuery,
  active,
  onAdvanced,
  sort,
  onSort,
  count,
  columnSorted = null,
  mode,
  onMode,
}: {
  query: string;
  onQuery: (q: string) => void;
  active: boolean;
  onAdvanced: () => void;
  sort: ProductSort;
  onSort: (s: ProductSort) => void;
  count: number;
  /** Tri par un en-tête de colonne en cours : le bouton affiche le nom de la colonne */
  columnSorted?: SortColumn | null;
  mode: "table" | "mosaic";
  onMode: (m: "table" | "mosaic") => void;
}) {
  const t = useTranslations("ui.products");
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="catalog-bar">
      <div className="relative min-w-0 flex-1 basis-56 sm:max-w-80">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder={t("filters.search")} aria-label={t("filters.search")} className="h-8 pl-8" />
      </div>
      <Button size="sm" variant="outline" onClick={onAdvanced} data-testid="advanced-search-open">
        <SearchIcon />
        {t("search.open")}
        {active && <span className="ml-0.5 rounded-full bg-green-strong px-1.5 text-[11px] leading-4 font-bold text-on-strong">1</span>}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline" data-testid="sort-button">
            <ArrowUpDownIcon />
            {t("sort.current", { sort: columnSorted ? t(`columns.${COLUMN_LABEL[columnSorted]}`) : t(`sort.${sort}`) })}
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
      <span className="flex-1" />
      <span className="text-sm text-muted-foreground" data-testid="catalog-count">
        {t("references", { count })}
      </span>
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
    </div>
  );
}

/** Libellé lisible d'une recherche avancée (pastille « recherche active ») */
export function useSearchLabel() {
  const t = useTranslations("ui.products");
  return (s: AdvancedSearch, sites: string[]) => {
    const parts: string[] = [];
    if (s.type !== "all") parts.push(t(`search.types.${s.type}`));
    if (s.scope !== "all") {
      const values = s.values.map((v) => scopeValueLabel(t, s.scope, v, sites));
      parts.push(values.length ? `${t(`search.scopes.${s.scope}`)} : ${values.join(", ")}` : t(`search.scopes.${s.scope}`));
    }
    return parts.join(" · ");
  };
}
type T = ReturnType<typeof useTranslations>;
function scopeValueLabel(t: T, scope: SearchScope, value: string, sites: string[]) {
  if (scope === "abc") return t("classLabel", { abc: value });
  if (scope === "rotation") return t(`rotation.${value}`);
  if (scope === "genre") return t(`genre.${value}`);
  if (scope === "site") return sites[Number(value)] ?? value;
  return value;
}

/** Pastille de la recherche active : ✕ pour revenir à la liste complète, « Modifier » pour rouvrir la fenêtre */
export function SearchChip({ label, count, onClear, onEdit }: { label: string; count: number; onClear: () => void; onEdit: () => void }) {
  const t = useTranslations("ui.products");
  return (
    <div role="status" data-testid="search-chip" className="flex flex-wrap items-center gap-2 text-sm">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-green/40 bg-green-l py-0.5 pr-1 pl-3 text-green-strong">
        <SearchIcon className="size-3.5" />
        <b>{label}</b> · {t("drill.count", { count })}
        <Button size="icon-sm" variant="ghost" className="size-6 rounded-full" aria-label={t("search.clear")} onClick={onClear}>
          <XIcon />
        </Button>
      </span>
      <button type="button" className="text-blue hover:underline" onClick={onEdit}>
        {t("search.edit")}
      </button>
    </div>
  );
}

/**
 * Recherche avancée (8e tour) : fenêtre centrée. À gauche, le type de recherche (un seul, numéroté, avec
 * le nombre de produits) ; à droite, le champ d'application et ses valeurs à cocher. Rien ne change tant
 * qu'on n'a pas cliqué « Exécuter ».
 */
export function AdvancedSearchDialog({
  open,
  onOpenChange,
  products,
  notes,
  sites,
  value,
  onApply,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  products: Product[];
  notes: DeliveryNote[];
  sites: string[];
  value: AdvancedSearch;
  onApply: (s: AdvancedSearch) => void;
}) {
  const t = useTranslations("ui.products");
  const [draft, setDraft] = useState(value);
  const [opened, setOpened] = useState(open);
  // Chaque ouverture repart de la recherche en cours
  if (open !== opened) {
    setOpened(open);
    if (open) setDraft(value);
  }
  const types = useMemo(() => availableSearchTypes(products, notes), [products, notes]);
  // « Un site » et « Un bon de livraison » retirés de la recherche (C2 du 13/12/2026) ; le site reste choisi par le filtre Site de l'écran
  const scopes = SEARCH_SCOPES.filter((s) => s !== "site" && s !== "deliveryNote" && (s !== "genre" || products.some((p) => p.genre !== "none")));
  const options = useMemo(() => scopeOptions(products, draft, notes), [products, draft, notes]);
  const count = useMemo(() => products.filter((p) => matchesSearch(p, draft, notes)).length, [products, draft, notes]);
  const run = () => {
    onApply(draft);
    onOpenChange(false);
  };
  const toggle = (v: string, on: boolean) => setDraft({ ...draft, values: on ? [...draft.values, v] : draft.values.filter((x) => x !== v) });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="flex max-h-[min(40rem,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden bg-transparent p-0 sm:max-w-3xl" data-testid="advanced-search">
        {/* Bandeau à la couleur de sélection choisie dans Personnalisation ; un seul « Exécuter », en bas (13/12/2026).
            Fenêtre sans fond propre : bandeau arrondi en haut, corps et pied blancs arrondis en bas : plus de liseré blanc au-dessus du bandeau (retour du 13/12) */}
        <div className="flex items-center gap-2 rounded-t-xl bg-selection px-4 py-2.5 text-selection-foreground" data-testid="advanced-search-head">
          <SearchIcon className="size-4" />
          <DialogTitle className="mr-auto text-base font-semibold">{t("search.title")}</DialogTitle>
          <Button size="icon-sm" variant="ghost" className="text-selection-foreground hover:bg-selection-foreground/15 hover:text-selection-foreground" aria-label={t("search.close")} onClick={() => onOpenChange(false)}>
            <XIcon />
          </Button>
        </div>
        <DialogDescription className="sr-only">{t("search.hint")}</DialogDescription>
        <div className="grid min-h-0 flex-1 overflow-y-auto bg-popover sm:grid-cols-[1fr_1fr]">
          <section className="border-b p-3 sm:border-r sm:border-b-0">
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("search.typeTitle")}</h3>
            <div role="radiogroup" aria-label={t("search.typeTitle")} className="flex flex-col gap-0.5" data-testid="search-types">
              {types.map(({ type, count: n }, i) => (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={draft.type === type}
                  data-type={type}
                  onClick={() => setDraft({ ...draft, type })}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-checked:bg-selection aria-checked:text-selection-foreground"
                >
                  <span className="w-5 text-right text-xs tabular-nums opacity-70">{i + 1}.</span>
                  <span className="flex-1">{t(`search.types.${type}`)}</span>
                  <span className="text-xs tabular-nums opacity-80">{n}</span>
                </button>
              ))}
            </div>
          </section>
          <section className="flex flex-col gap-2 p-3">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("search.scopeTitle")}</h3>
            <Select value={draft.scope} onValueChange={(v) => setDraft({ ...draft, scope: v as SearchScope, values: [] })}>
              <SelectTrigger size="sm" aria-label={t("search.scopeTitle")} className="w-full" data-testid="search-scope">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {scopes.map((s) => (
                  <SelectItem key={s} value={s}>
                    {t(`search.scopes.${s}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {scopeHasValues(draft.scope) ? (
              <ul className="flex flex-col gap-0.5" data-testid="search-values">
                {/* « Tout cocher » avant les choix (retour du 13/12/2026) */}
                {options.length > 1 && (
                  <li className="flex items-center gap-2 rounded-md border-b px-2 py-1 pb-1.5 hover:bg-muted">
                    <Checkbox
                      id={`sv-${draft.scope}-all`}
                      data-testid="search-values-all"
                      checked={draft.values.length === options.length ? true : draft.values.length ? "indeterminate" : false}
                      onCheckedChange={(c) => setDraft({ ...draft, values: c === true ? options.map((o) => o.value) : [] })}
                    />
                    <label htmlFor={`sv-${draft.scope}-all`} className="flex-1 cursor-pointer text-sm font-medium">
                      {t("search.tickAll")}
                    </label>
                  </li>
                )}
                {options.map((o) => {
                  const id = `sv-${draft.scope}-${o.value}`;
                  return (
                    <li key={o.value} className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-muted">
                      <Checkbox id={id} checked={draft.values.includes(o.value)} onCheckedChange={(c) => toggle(o.value, c === true)} />
                      <label htmlFor={id} className="flex-1 cursor-pointer text-sm">
                        {scopeValueLabel(t, draft.scope, o.value, sites)}
                      </label>
                      <span className="text-xs text-muted-foreground tabular-nums">{o.count}</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">{t("search.nothingToTick")}</p>
            )}
          </section>
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-b-xl border-t bg-popover px-4 py-2.5">
          <span className="mr-auto text-sm text-muted-foreground" data-testid="search-count">
            {t("search.matching", { count })}
          </span>
          <Button variant="ghost" size="sm" onClick={() => setDraft(EMPTY_SEARCH)}>
            {t("search.reset")}
          </Button>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            {t("search.cancel")}
          </Button>
          <Button size="sm" onClick={run} data-testid="search-run" className="bg-selection text-selection-foreground hover:bg-selection/90">
            <CheckIcon />
            {t("search.run")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Stock par site avec barres et seuil (fiche visuelle et aperçu) */
export function SiteStockBars({ product: p, sites }: { product: Product; sites: string[] }) {
  const t = useTranslations("ui.products");
  const max = Math.max(1, ...p.stock);
  return (
    <div>
      <ul className="flex flex-col gap-2">
        {sites.map((s, i) => (
          <li key={s} className="grid grid-cols-[5rem_1fr_3rem] items-center gap-3 text-sm">
            <b className="truncate">{s}</b>
            <span className={`h-2.5 overflow-hidden rounded-full ${p.stock[i] <= 0 ? "bg-red-l" : "bg-muted"}`}>
              <span className={`block h-full rounded-full ${p.stock[i] <= 0 ? "bg-red" : p.stock[i] <= p.threshold ? "bg-amber" : "bg-green"}`} style={{ width: `${(Math.max(0, p.stock[i]) / max) * 100}%` }} />
            </span>
            <b className={`text-right tabular-nums ${p.stock[i] <= 0 ? "text-red-strong" : ""}`} data-out={p.stock[i] <= 0 || undefined}>{p.stock[i]}</b>
          </li>
        ))}
      </ul>
      <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-[13px] text-muted-foreground" data-testid="threshold-info">{t("thresholdInfo", { n: p.threshold })}</p>
    </div>
  );
}

export type QuickAction = "adjust" | "transfer" | "order" | "label";
const QUICK_ICONS: Record<QuickAction, ReactNode> = { adjust: <DiffIcon />, transfer: <ArrowLeftRightIcon />, order: <ShoppingCartIcon />, label: <TagIcon /> };
/** Les 4 boutons rapides de la fiche visuelle */
/** pending : « Ajuster » mis en avant quand des informations modifiées dans la fiche attendent d'être validées */
export function QuickActions({ onAction, compact, pending }: { onAction: (a: QuickAction) => void; compact?: boolean; pending?: boolean }) {
  const t = useTranslations("ui.products");
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {(Object.keys(QUICK_ICONS) as QuickAction[]).map((k) => {
        // Boutons pas encore prêts grisés (D1 du 13/12/2026) ; « Ajuster » n'est actif que s'il y a des modifications à valider
        const off = k === "transfer" || k === "order" || (k === "adjust" && !pending);
        return (
          <span key={k} className="grid" title={off ? t(k !== "adjust" ? "quickSoon" : compact ? "quickAdjustSheet" : "quickAdjustIdle") : undefined}>
            <Button
              variant="outline"
              className={`${compact ? "h-14" : "h-16"} flex-col gap-1 [&_svg]:size-5 ${pending && k === "adjust" ? "border-selection bg-selection/10 text-selection ring-2 ring-selection/40" : ""}`}
              data-pending={(pending && k === "adjust") || undefined}
              data-quick={k}
              disabled={off}
              onClick={() => onAction(k)}
            >
              {QUICK_ICONS[k]}
              {t(`quick.${k}`)}
            </Button>
          </span>
        );
      })}
    </div>
  );
}

/** En-tête de la fiche visuelle : photo, nom, code · catégorie, prix, pastilles */
/** bleed : la photo occupe tout le haut de la carte, bord à bord (fiche visuelle, comme la maquette) */
export function ProductIdentity({ product: p, photo = "aspect-[4/3]", bleed = false }: { product: Product; photo?: string; bleed?: boolean }) {
  const t = useTranslations("ui.products");
  return (
    <>
      <div className={photo} data-testid={bleed ? "identity-photo" : undefined}>
        <ProductThumb product={p} size="fill" className={`${bleed ? "rounded-none" : "rounded-lg"} [&_svg]:size-16`} />
      </div>
      <div className={`flex min-w-0 flex-col gap-1 ${bleed ? "px-4 pb-4" : ""}`}>
        <h2 className="text-2xl font-semibold">{p.name}</h2>
        <p className="text-sm text-muted-foreground">
          {p.code} · {p.family}
        </p>
        <p className="mt-1 text-2xl font-bold tabular-nums">{money(p.sale)}</p>
        <div className="flex flex-wrap gap-1">
          <AbcPill abc={p.abc} long />
          <RotationPill rotation={p.rotation} />
          {p.consignment && <Pill className="bg-blue-l text-blue">{t("supply.consignment")}</Pill>}
          {p.promo > 0 && <Pill className="bg-amber-l text-amber">{t("promoPill", { price: money(p.promo) })}</Pill>}
        </div>
      </div>
    </>
  );
}

/** Aperçu du produit (menu Action → Aperçu) : synthèse de la fiche visuelle dans une fenêtre centrée */
export function ProductPreviewDialog({
  product,
  sites,
  onOpenChange,
  onEdit,
  onOpenSheet,
  onQuick,
}: {
  product: Product | null;
  sites: string[];
  onOpenChange: (o: boolean) => void;
  onEdit: (p: Product) => void;
  onOpenSheet: (p: Product) => void;
  onQuick: (p: Product, a: QuickAction) => void;
}) {
  const t = useTranslations("ui.products");
  const tabs = useTranslations("ui.products.tabs");
  return (
    <Dialog open={product !== null} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl" data-testid="product-preview">
        <div className="border-b px-4 py-3 pr-12">
          <DialogTitle className="text-base font-semibold">{t("preview.title")}</DialogTitle>
          <DialogDescription className="sr-only">{t("preview.hint")}</DialogDescription>
        </div>
        {product && (
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4">
            <div className="grid gap-4 sm:grid-cols-[150px_1fr]">
              <ProductIdentity product={product} photo="aspect-square w-[150px]" />
            </div>
            {/* Statut et stock total (maquette « Détails du produit ») */}
            <div className="flex flex-wrap items-center gap-3 text-sm" data-testid="preview-status">
              <StatusBadge status={stockStatus(product)} />
              <span className="text-muted-foreground">{t("totalStock")}</span>
              <b className="tabular-nums">{t("unitsLong", { n: totalStock(product) })}</b>
            </div>
            <QuickActions compact onAction={(a) => onQuick(product, a)} />
            <div className="rounded-xl border p-3">
              <h3 className="mb-3 text-sm font-semibold">{tabs("stock")}</h3>
              <SiteStockBars product={product} sites={sites} />
            </div>
          </div>
        )}
        {product && (
          <div className="flex flex-wrap justify-end gap-2 border-t px-4 py-2.5">
            <Button variant="outline" size="sm" onClick={() => onEdit(product)}>
              <PencilIcon />
              {t("edit")}
            </Button>
            <Button size="sm" onClick={() => onOpenSheet(product)}>
              <FileTextIcon />
              {t("preview.openSheet", { n: 7 })}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Bulle d'information au survol d'un produit (prix, marge, stock et ventes par site, rotation, déclinaisons) */
export function ProductBubble({ product: p, sites }: { product: Product; sites: string[] }) {
  const t = useTranslations("ui.products");
  const { costHidden } = useProductsData();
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
      {!costHidden && row(t("purchasePrice"), money(p.purchase))}
      {row(t("salePrice"), money(p.sale))}
      {!costHidden && row(t("bubble.margin"), `${money(m.unit)} · ${m.rate} %`, m.unit < 0 ? "text-red-strong" : "text-green-strong")}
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

/** En-tête de colonne triable : flèches ↕ (sans tri), ▲ (croissant), ▼ (décroissant) */
function SortHeader({ column, label, right, sort, onSort }: { column: SortColumn; label: string; right?: boolean; sort: ColumnSort; onSort: (c: SortColumn) => void }) {
  const t = useTranslations("ui.products");
  const dir = sort?.column === column ? sort.dir : null;
  const Icon = dir === "asc" ? ArrowUpIcon : dir === "desc" ? ArrowDownIcon : ArrowUpDownIcon;
  return (
    <button
      type="button"
      onClick={() => onSort(column)}
      data-sort={column}
      data-dir={dir ?? "none"}
      aria-label={t("sortBy", { column: label })}
      className={`inline-flex items-center gap-1 rounded-sm font-medium outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring ${right ? "ml-auto" : ""} ${dir ? "text-foreground" : ""}`}
    >
      {label}
      <Icon className={`size-3.5 ${dir ? "" : "opacity-40"}`} />
    </button>
  );
}

/**
 * Tableau des produits : en-têtes triables (croissant, décroissant, sans tri), liste continue sans pages
 * (en-tête fixe), menu Action ⋮ : Aperçu, Supprimer (« Modifier » retiré le 13/12/2026 : la fiche est modifiable directement). Clic sur une ligne = fiche.
 * Sur les vraies données : « Archiver » au lieu de « Supprimer » (jamais de suppression), absent sans le droit ; colonne prix d'achat masquée sans le droit de voir le coût.
 */
export function ProductTable({
  products,
  site,
  sites,
  onOpen,
  onPreview,
  onDelete,
  columnSort,
  onColumnSort,
}: {
  products: Product[];
  site: number;
  sites: string[];
  onOpen: (p: Product) => void;
  onPreview: (p: Product) => void;
  onDelete?: (p: Product) => void;
  columnSort: ColumnSort;
  onColumnSort: (c: SortColumn) => void;
}) {
  const t = useTranslations("ui.products");
  const { demo, costHidden } = useProductsData();
  const columns = useMemo<ColumnDef<Product>[]>(() => {
    const sortable = (column: SortColumn, label: string, right = false) =>
      function Header() {
        return <SortHeader column={column} label={label} right={right} sort={columnSort} onSort={onColumnSort} />;
      };
    return [
      { id: "code", header: sortable("code", t("columns.code")), cell: ({ row }) => <span className="text-muted-foreground tabular-nums">{row.original.code}</span> },
      {
        id: "product",
        header: sortable("name", t("columns.product")),
        cell: ({ row }) => (
          <WithBubble product={row.original} sites={sites}>
            <span className="flex items-center gap-2.5">
              <ProductThumb product={row.original} size="sm" />
              <span className="font-medium">{row.original.name}</span>
            </span>
          </WithBubble>
        ),
      },
      { id: "category", header: sortable("family", t("columns.category")), cell: ({ row }) => row.original.family },
      { id: "qty", header: sortable("qty", t("columns.qty"), true), cell: ({ row }) => <span className="block text-right tabular-nums">{units(siteStock(row.original, site))}</span> },
      { id: "status", header: sortable("status", t("columns.status")), cell: ({ row }) => <StatusBadge status={stockStatus(row.original, site)} /> },
      { id: "sale", header: sortable("sale", t("columns.sale"), true), cell: ({ row }) => <span className="block text-right tabular-nums">{money(row.original.sale)}</span> },
      ...(costHidden
        ? []
        : [{ id: "purchase", header: () => <span className="block text-right">{t("columns.purchase")}</span>, cell: ({ row }) => <span className="block text-right tabular-nums">{money(row.original.purchase)}</span> } satisfies ColumnDef<Product>]),
      {
        id: "action",
        header: () => t("columns.action"),
        cell: ({ row }) => (
          <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-sm" variant="ghost" aria-label={t("columns.actionFor", { name: row.original.name })}>
                  <EllipsisVerticalIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-40">
                <DropdownMenuItem onSelect={() => onPreview(row.original)}>
                  <EyeIcon />
                  {t("actions.preview")}
                </DropdownMenuItem>
                {onDelete && (
                  <DropdownMenuItem variant="destructive" onSelect={() => onDelete(row.original)}>
                    {demo ? <Trash2Icon /> : <ArchiveIcon />}
                    {demo ? t("actions.delete") : t("actions.archive")}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </span>
        ),
      },
    ];
  }, [t, site, sites, onPreview, onDelete, columnSort, onColumnSort, demo, costHidden]);
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({ data: products, columns, getCoreRowModel: getCoreRowModel() });
  if (!products.length) return <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t("empty")}</p>;
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="max-h-[70dvh] overflow-auto" data-testid="product-table-scroll">
        <Table aria-label={t("table")}>
          <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_var(--color-border)]">
            {table.getHeaderGroups().map((g) => (
              <TableRow key={g.id}>
                {g.headers.map((h) => (
                  <TableHead key={h.id} className={h.column.id === "qty" || h.column.id === "sale" ? "text-right [&>button]:ml-auto [&>button]:flex" : ""}>
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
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
        <p className="border-t px-3 py-2 text-center text-xs text-muted-foreground" data-testid="table-end">
          {t("listEnd", { count: products.length })}
        </p>
      </div>
    </div>
  );
}
