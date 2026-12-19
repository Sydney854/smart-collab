"use client";

import { ConfirmDialog, StorageScopeContext, useBackStep, useToast } from "@smart-collab/ui";
import { ScannerDialog } from "@smart-collab/ui/components/products/scanner";
import { AdvancedSearchDialog, CatalogBar, ProductMosaic, ProductPreviewDialog, ProductTable, type QuickAction, SearchChip, useSearchLabel } from "@smart-collab/ui/components/products/catalog";
import { LabelEntryLine, LabelLayoutBar, type LabelMargins, type LabelOptions, LabelOptionsPanel, LabelPrintWindow, LabelQueue } from "@smart-collab/ui/components/products/labels";
import { ProductsOverview, type DrillRequest } from "@smart-collab/ui/components/products/overview";
import { PeriodSiteBar, type ProductPeriod, ProductsDataContext, SiteSelect, defaultPeriod } from "@smart-collab/ui/components/products/parts";
import { type NewProduct, ProductCreate, type ProductChoices, variantLabel } from "@smart-collab/ui/components/products/wizard";
import { choicesFromRows, productsFromRows } from "@smart-collab/ui/lib/products-db";
import { type Catalogue, type InventoryResult, type InventoryRights, archiveProduct, createProduct, loadCatalogue, loadMovements, updateProduct } from "@/lib/inventory/actions";
import { format } from "date-fns";
import { Button } from "@smart-collab/ui/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@smart-collab/ui/components/ui/tabs";

/** Onglets du haut (Vue d'ensemble, Produits, Étiquettes) : présentation d'origine, trait foncé, texte normal (retour du 13/12/2026, en attente du choix parmi 4 styles) */
// Pas de cadre vert au clic (le composant donne le focus à la souris) ; au clavier, le texte d'un onglet non actif est souligné (l'actif a déjà son trait)
const TOP_TAB = "flex-none after:bg-foreground! data-active:font-medium! focus-visible:border-transparent! focus-visible:ring-0! focus-visible:outline-none! not-data-active:focus-visible:underline underline-offset-4";
import { useProductCreation, useProductSheet } from "@smart-collab/ui/hooks/use-product-display";
import {
  type CatalogFilters,
  type ColumnSort,
  DEMO_COMPANY,
  DEMO_SITES,
  EMPTY_FILTERS,
  EMPTY_SEARCH,
  type LabelLine,
  type Movement,
  type Product,
  type ProductSort,
  type SortColumn,
  classifyAbc,
  demoBarcode,
  variantBarcode,
  demoDeliveryNotes,
  demoProducts,
  drillToSearch,
  filterProducts,
  isSearchActive,
  labelPrice,
  nextColumnSort,
  rotationOf,
  scopeToSite,
  sortProducts,
} from "@smart-collab/ui/lib/products";
import { ChevronLeftIcon, InfoIcon, PlusIcon, PrinterIcon, RefreshCwIcon, RotateCcwIcon, ScanBarcodeIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { type ProductPatch, ProductSheetPage, ProductSheetVisual } from "./ProductSheets";
import { patchOf } from "@smart-collab/ui/components/products/sheet";

/** « Aujourd'hui » de la démonstration : fixe, pour des captures et des tests stables */
export const DEMO_TODAY = "2026-12-12";
type View = "overview" | "catalog" | "product" | "create" | "labels";

/**
 * Produits et stocks (présentation DreamsERP, 8e tour validé). La fiche produit (page ou visuelle) et la façon de
 * créer un produit se choisissent dans Paramètres → Personnalisation (administrateur).
 * - Démonstration sans connexion : données fictives, tout reste en mémoire.
 * - Connecté (branchement du 19/12/2026) : produits, stock et mouvements lus dans Supabase ; création, modification
 *   et archivage par les actions serveur (droits revérifiés par la base, tout est tracé au journal).
 *   Sans le droit inventory.view (ou sans base configurée), la démonstration s'affiche avec son bandeau.
 */
export function ProductsScreen() {
  const scope = useContext(StorageScopeContext);
  return scope === "demo" ? <ProductsWorkspace initial={demoProducts()} sites={DEMO_SITES} company={DEMO_COMPANY} today={DEMO_TODAY} /> : <ProductsConnected />;
}

/** Ce que l'écran demande à la base quand il est branché sur les vraies données */
type Backend = {
  rights: InventoryRights;
  choices: ProductChoices;
  create: (values: NewProduct) => Promise<InventoryResult>;
  update: (p: Product, patch: ProductPatch) => Promise<InventoryResult>;
  archive: (p: Product, reason: string) => Promise<InventoryResult>;
  movements: (p: Product) => Promise<Movement[]>;
  /** Relit le catalogue après une écriture : l'écran montre toujours ce que la base a enregistré */
  reload: () => Promise<Product[] | null>;
};
type Live = { catalogue: Catalogue; products: Product[] };

function ProductsConnected() {
  const t = useTranslations("ui.products");
  const [state, setState] = useState<"loading" | "demo" | "error" | Live>("loading");
  const fetchLive = useCallback(async (): Promise<Live | null> => {
    const catalogue = await loadCatalogue();
    return catalogue ? { catalogue, products: productsFromRows(catalogue.rows) } : null;
  }, []);
  const [attempt, setAttempt] = useState(0);
  const load = () => {
    setState("loading");
    setAttempt((n) => n + 1);
  };
  useEffect(() => {
    let alive = true;
    fetchLive().then(
      (l) => alive && setState(l ?? "demo"),
      () => alive && setState("error"),
    );
    return () => {
      alive = false;
    };
  }, [fetchLive, attempt]);
  const live = typeof state === "object" ? state : null;
  const backend = useMemo<Backend | null>(() => {
    if (!live) return null;
    const siteIds = live.catalogue.rows.sites.map((s) => s.id);
    return {
      rights: live.catalogue.rights,
      choices: choicesFromRows(live.catalogue.rows, live.products),
      create: (v) =>
        createProduct({
          name: v.name,
          reference: v.reference,
          category: v.category,
          subCategory: v.subCategory,
          genre: v.genre,
          supplier: v.supplier,
          consignment: v.supply === "consignment",
          description: v.description,
          unit: v.unit,
          purchase: live.catalogue.rights.cost ? v.purchase : null,
          sale: v.sale,
          vat: v.vat,
          promo: v.promo,
          threshold: v.threshold,
          maxStock: v.maxStock === "" ? null : Number(v.maxStock),
          variants: v.variants.filter((x) => x.value.trim()).map((x) => variantLabel(x, v.unit, (u) => u)),
          opening: v.received > 0 && siteIds[v.receivedSite] ? { siteId: siteIds[v.receivedSite], qty: v.received } : null,
        }),
      update: (p, patch) => {
        const before = patchOf(p);
        const changed = <K extends keyof ProductPatch>(k: K) => JSON.stringify(patch[k]) !== JSON.stringify(before[k]);
        const keys = ["name", "code", "family", "subFamily", "genre", "consignment", "supplier", "purchase", "sale", "promo", "threshold", "vat", "leadTime"] as const;
        const changes = Object.fromEntries(keys.filter(changed).map((k) => [k, patch[k]]));
        if (changed("maxStock")) Object.assign(changes, { maxStock: patch.maxStock ?? null });
        return updateProduct(p.dbId ?? "", changes);
      },
      archive: (p, reason) => archiveProduct(p.dbId ?? "", reason),
      movements: (p) => loadMovements(p.variantIds ?? [], siteIds),
      reload: async () => {
        const l = await fetchLive();
        if (l) setState(l);
        return l?.products ?? null;
      },
    };
  }, [live, fetchLive]);

  if (state === "loading")
    return (
      <div className="sc-page flex flex-col gap-3" data-testid="products-loading" aria-busy>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  if (state === "error")
    return (
      <div className="sc-page">
        <p role="alert" data-testid="products-load-error" className="flex flex-wrap items-center gap-2 rounded-xl border border-red/40 bg-red-l px-3 py-2 text-sm text-red-strong">
          {t("db.loadError")}
          <Button size="sm" variant="outline" onClick={load}>
            <RefreshCwIcon />
            {t("db.retry")}
          </Button>
        </p>
      </div>
    );
  if (state === "demo" || !live || !backend) return <ProductsWorkspace initial={demoProducts()} sites={DEMO_SITES} company={DEMO_COMPANY} today={DEMO_TODAY} banner />;
  return (
    <ProductsWorkspace
      initial={live.products}
      sites={live.catalogue.rows.sites.map((s) => s.name)}
      company={live.catalogue.company}
      today={format(new Date(), "yyyy-MM-dd")}
      backend={backend}
    />
  );
}

type WorkspaceProps = {
  initial: Product[];
  sites: string[];
  company: string;
  today: string;
  /** Démonstration affichée à une personne connectée : bandeau « données fictives » */
  banner?: boolean;
  backend?: Backend;
};

function ProductsWorkspace({ initial, sites, company, today, banner, backend }: WorkspaceProps) {
  const t = useTranslations("ui.products");
  const tc = useTranslations("ui.products.create");
  const toast = useToast();
  const [sheetKind] = useProductSheet();
  const [creationKind] = useProductCreation();
  const searchLabel = useSearchLabel();
  const [catalogue, setCatalogue] = useState<Product[]>(initial);
  // Bons de livraison : fictifs en démonstration ; sur les vraies données, ils viendront des achats (lot 4)
  const notes = useMemo(() => (backend ? [] : demoDeliveryNotes(catalogue)), [catalogue, backend]);
  // Une écriture à la fois (double clic) : les boutons restent, la seconde demande est ignorée
  const [busy, setBusy] = useState(false);
  const rights = backend?.rights;
  const dataKind = useMemo(() => ({ demo: !backend, costHidden: Boolean(backend && !backend.rights.cost) }), [backend]);
  const dbError = (r: InventoryResult) => toast.error(t(`db.errors.${r.error ?? "failed"}`));
  const [view, setViewRaw] = useState<View>("overview");
  const [current, setCurrent] = useState<number | null>(null);
  /**
   * Chemin parcouru (décision du 13/12/2026) : chaque passage d'un écran à un autre est mémorisé,
   * et « Retour » ramène à l'écran précédent, même à travers plusieurs écrans (vue d'ensemble → fiche → étiquettes…).
   */
  const [trail, setTrail] = useState<{ view: View; current: number | null }[]>([]);
  const setView = (next: View, nextProduct?: number) => {
    if (view !== next || (nextProduct !== undefined && nextProduct !== current)) setTrail((xs) => [...xs, { view, current }].slice(-30));
    setViewRaw(next);
  };
  const back = () => {
    const prev = trail.at(-1);
    setTrail((xs) => xs.slice(0, -1));
    setViewRaw(prev?.view ?? "catalog");
    if (prev?.current != null) setCurrent(prev.current);
  };
  const prevPlace = trail.at(-1);
  const [site, setSite] = useState(-1);
  const [period, setPeriod] = useState<ProductPeriod>(defaultPeriod);
  const [filters, setFilters] = useState<CatalogFilters>(EMPTY_FILTERS);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sort, setSort] = useState<ProductSort>("newest");
  const [columnSort, setColumnSort] = useState<ColumnSort>(null);
  const [mode, setMode] = useState<"table" | "mosaic">("table");
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState<Product | null>(null);
  const [removing, setRemoving] = useState<Product | null>(null);
  // Étiquettes
  const [lines, setLines] = useState<LabelLine[]>([]);
  const [uid, setUid] = useState(1);
  const [options, setOptions] = useState<LabelOptions>({ showName: true, price: "shop", showLot: true, showDate: true, date: today, showCompany: true });
  const [startCell, setStartCell] = useState(0);
  const [margins, setMargins] = useState<LabelMargins>({ top: 10, left: 5 });
  const [printOpen, setPrintOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  const scoped = useMemo(() => scopeToSite(catalogue, site), [catalogue, site]);
  // Même ensemble que la vue d'ensemble : un site choisi s'applique au stock, à la rotation et au classement ABC
  const list = useMemo(() => sortProducts(filterProducts(scoped, filters, notes), sort, site, columnSort), [scoped, filters, notes, sort, site, columnSort]);
  const product = catalogue.find((p) => p.id === current) ?? null;

  const open = (p: Product) => {
    setCurrent(p.id);
    setEditing(false);
    setPreview(null);
    setView("product", p.id);
  };
  const edit = (p: Product) => {
    setCurrent(p.id);
    setEditing(true);
    setPreview(null);
    setView("product", p.id);
  };
  const drill = (d: DrillRequest) => {
    setFilters({ ...EMPTY_FILTERS, search: drillToSearch(d.filter) });
    if (d.filter.site !== undefined && d.filter.site >= 0) setSite(d.filter.site);
    setView("catalog");
  };
  const sortColumn = useCallback((c: SortColumn) => setColumnSort((cur) => nextColumnSort(cur, c)), []);
  const addLine = (l: Omit<LabelLine, "uid">) => {
    setLines((xs) => [...xs, { ...l, uid }]);
    setUid((n) => n + 1);
  };
  function labelsFor(p: Product) {
    // Produit à déclinaisons : une ligne par déclinaison, chacune avec son propre code-barres (A2 du 13/12/2026)
    const base = { productId: p.id, code: p.code, price: p.sale, qty: 1, lot: "", expiry: "" };
    const add = p.variants.length ? p.variants.map((v, i) => ({ ...base, name: `${p.name} · ${v.split(" · ")[0]}`, variant: i })) : [{ ...base, name: p.name }];
    setLines((xs) => [...xs, ...add.map((l, i) => ({ ...l, uid: uid + i }))]);
    setUid((n) => n + add.length);
    setPreview(null);
    setView("labels");
  }
  // Scanner : code lu par la caméra (ou tapé) → fiche du produit ou de la déclinaison correspondante
  function scanned(code: string) {
    const hit = catalogue.find((p) => p.code === code || (p.barcode || demoBarcode(p.id)) === code || p.variants.some((_, i) => variantBarcode(p.id, i) === code));
    // Code inconnu : signalé dans la fenêtre du Scanner (renvoie false)
    if (!hit) return false;
    setScanOpen(false);
    open(hit);
    return true;
  }
  function quick(p: Product, a: QuickAction) {
    // Seule « Étiquette » est active ici ; « Ajuster » est géré par la fiche, les autres sont grisés (D1)
    if (a === "label") labelsFor(p);
  }
  async function save(patch: ProductPatch) {
    if (!product) return;
    if (backend) {
      // Les déclinaisons et les documents se saisissent à la création (documents enregistrés plus tard)
      if (JSON.stringify(patch.variants) !== JSON.stringify(product.variants)) return toast.error(t("db.errors.variantsLocked"));
      if (busy) return;
      setBusy(true);
      const r = await backend.update(product, patch).finally(() => setBusy(false));
      if (!r.ok) return dbError(r);
      const fresh = await backend.reload();
      if (fresh) setCatalogue(fresh);
      setEditing(false);
      toast.success(t("saved", { name: patch.name }));
      return;
    }
    setCatalogue((xs) => xs.map((p) => (p.id === product.id ? { ...p, ...patch } : p)));
    setEditing(false);
    toast.success(t("saved", { name: patch.name }));
  }
  /**
   * Démonstration : un produit qui a des mouvements est archivé (motif obligatoire), sinon il est supprimé.
   * Vraies données : toujours archivé avec motif (aucune suppression physique, EF-GEN-02).
   */
  const hasMovements = (p: Product) => Boolean(backend) || p.received.some((n) => n > 0) || p.sold.some((n) => n > 0);
  async function remove(p: Product, reason?: string) {
    if (backend) {
      if (busy) return;
      setBusy(true);
      const r = await backend.archive(p, reason ?? "").finally(() => setBusy(false));
      if (!r.ok) return dbError(r);
      const fresh = await backend.reload();
      if (fresh) setCatalogue(fresh);
      setTrail((xs) => xs.filter((x) => !(x.view === "product" && x.current === p.id)));
      if (current === p.id) setViewRaw("catalog");
      toast.success(t("archived", { name: p.name, reason: reason ?? "" }));
      return;
    }
    setCatalogue((xs) => xs.filter((x) => x.id !== p.id));
    // Le produit retiré disparaît aussi du chemin de « Retour »
    setTrail((xs) => xs.filter((x) => !(x.view === "product" && x.current === p.id)));
    if (current === p.id) setViewRaw("catalog");
    toast.success(hasMovements(p) ? t("archived", { name: p.name, reason: reason ?? "" }) : t("deleted", { name: p.name }));
  }
  /** Après la création : fiche du produit, ou étiquettes si « Créer et imprimer » */
  function afterCreate(p: Product, values: NewProduct, print: boolean) {
    toast.success(tc("created", { code: p.code, barcode: p.barcode }));
    setCurrent(p.id);
    setEditing(false);
    if (print) {
      setLines((xs) => [...xs, { uid, productId: p.id, code: p.code, name: p.name, price: p.sale, qty: Math.max(1, values.received), lot: "", expiry: "" }]);
      setUid((n) => n + 1);
      setViewRaw("labels");
    } else setViewRaw("product");
  }
  async function create(values: NewProduct, print: boolean) {
    if (backend) {
      if (busy) return;
      setBusy(true);
      const r = await backend.create(values).finally(() => setBusy(false));
      if (!r.ok) return dbError(r);
      const fresh = await backend.reload();
      const made = fresh?.find((x) => x.dbId === r.id);
      if (!fresh || !made) return toast.error(t("db.errors.failed"));
      setCatalogue(fresh);
      afterCreate(made, values, print);
      return;
    }
    const id = Math.max(...catalogue.map((p) => p.id)) + 1;
    const received = sites.map((_, i) => (i === values.receivedSite ? values.received : 0));
    const sold = sites.map(() => 0);
    const { rate, rotation } = rotationOf(values.received, 0);
    const unitName = (u: string) => tc(`units.${u}`);
    const p: Product = {
      id,
      code: values.reference || `PRD-0${id}`,
      // Le code-barres est attribué à l'enregistrement (8e tour), jamais saisi
      barcode: demoBarcode(id),
      name: values.name,
      family: values.category,
      subFamily: values.subCategory,
      genre: values.genre,
      supplier: values.supplier,
      purchase: values.purchase,
      sale: values.sale,
      promo: values.promo,
      received,
      sold,
      stock: received,
      threshold: values.threshold,
      maxStock: values.maxStock === "" ? undefined : Number(values.maxStock),
      consignment: values.supply === "consignment",
      unit: values.unit,
      vat: values.vat,
      variants: values.variants.filter((v) => v.value.trim()).map((v) => variantLabel(v, values.unit, unitName)),
      week: [0, 0, 0, 0, 0, 0, 0],
      hue: id % 7,
      revenue: 0,
      margin: 0,
      rotationRate: rate,
      rotation,
      abc: "C",
    };
    const next = [...catalogue, p];
    classifyAbc(next).forEach((c, i) => (next[i] = { ...next[i], abc: c }));
    setCatalogue(next);
    // Après la création, « Retour » ramène à l'écran d'avant le formulaire, pas au formulaire
    afterCreate(p, values, print);
  }

  const nav = (
    <Tabs value={view === "product" ? "catalog" : view === "create" ? "catalog" : view} onValueChange={(v) => v !== "catalog" && setView(v as View)}>
      <div className="overflow-x-auto">
        <TabsList variant="line" className="w-max">
          <TabsTrigger value="overview" className={TOP_TAB}>{t("nav.overview")}</TabsTrigger>
          <TabsTrigger value="catalog" className={TOP_TAB} onClick={() => setView("catalog")}>
            {t("nav.catalog")}
          </TabsTrigger>
          <TabsTrigger value="labels" className={TOP_TAB}>{t("nav.labels")}</TabsTrigger>
        </TabsList>
      </div>
    </Tabs>
  );

  // En-tête du catalogue (8e tour) : titre, Scanner, Nouveau produit, puis le site
  const catalogHead = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="mr-auto">
        <h2 className="text-xl font-semibold">{t("catalogTitleA")}</h2>
        <p className="text-sm text-muted-foreground">{t("references", { count: list.length })}</p>
      </div>
      <Button variant="outline" onClick={() => setScanOpen(true)} data-testid="scan-button">
        <ScanBarcodeIcon />
        {t("scan")}
      </Button>
      {(!rights || rights.create) && (
        <Button onClick={() => setView("create")}>
          <PlusIcon />
          {t("newProduct")}
        </Button>
      )}
      <SiteSelect sites={sites} value={site} onChange={setSite} label />
    </div>
  );

  // Flèche de retour de la fenêtre (demande du 13/12/2026) : ferme d'abord la fenêtre ouverte par-dessus,
  // puis revient à l'écran précédent ; quand il n'y a plus rien en arrière, la fenêtre se réduit
  useBackStep(() => {
    if (printOpen) setPrintOpen(false);
    else if (scanOpen) setScanOpen(false);
    else if (searchOpen) setSearchOpen(false);
    else if (preview) setPreview(null);
    else if (removing) setRemoving(null);
    else return false;
    return true;
  }, 2);
  useBackStep(() => {
    if (!trail.length) return false;
    back();
    return true;
  }, 0);

  /** Nom de l'écran précédent, pour le fil d'Ariane et le bouton Retour */
  const backLabel = !prevPlace
    ? t("nav.catalog")
    : prevPlace.view === "product"
      ? (catalogue.find((p) => p.id === prevPlace.current)?.name ?? t("nav.catalog"))
      : prevPlace.view === "create"
        ? t("newProduct")
        : t(`nav.${prevPlace.view}`);
  const backButton = trail.length > 0 && (
    <Button variant="outline" onClick={back} data-testid="screen-back">
      <ChevronLeftIcon />
      {t("back")}
    </Button>
  );

  const sheetProps = product && {
    product,
    sites,
    today,
    onBack: back,
    backLabel,
    suppliers: backend ? backend.choices.suppliers : [...new Set(catalogue.map((p) => p.supplier))].sort(),
    editing,
    onNew: !rights || rights.create ? () => setView("create") : undefined,
    onSave: !rights || rights.update ? save : undefined,
    onArchive: !rights || rights.update ? () => setRemoving(product) : undefined,
    loadMovements: backend?.movements,
  };

  return (
    <ProductsDataContext.Provider value={dataKind}>
    <div className="sc-page flex flex-col gap-4" data-sheet={sheetKind} data-creation={creationKind} data-testid="products-screen">
      {banner && (
        <p role="note" data-testid="products-demo-banner" className="flex items-start gap-2 rounded-xl border border-amber/40 bg-amber-l px-3 py-2 text-sm text-amber">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          {t("connectedDemo")}
        </p>
      )}
      {nav}

      {view === "overview" && (
        <>
          <div>
            <h2 className="text-xl font-semibold">{t("overview.title")}</h2>
            <p className="text-sm text-muted-foreground">{t("overview.subtitle", { products: catalogue.length, sites: sites.length })}</p>
          </div>
          <PeriodSiteBar period={period} onPeriod={setPeriod} sites={sites} site={site} onSite={setSite} />
          <ProductsOverview products={scoped} sites={sites} onDrill={drill} onOpen={open} lateCounts={backend ? 0 : 2} />
        </>
      )}

      {view === "catalog" && (
        <>
          {catalogHead}
          {/* Barre d'outils, tableau ou tuiles de la Mosaïque dans une même carte (A5 du 13/12/2026) */}
          <div className="flex flex-col gap-2.5 rounded-xl border bg-card p-2.5 shadow-card" data-testid="catalog-card">
            <CatalogBar
              query={filters.query}
              onQuery={(query) => setFilters({ ...filters, query })}
              active={isSearchActive(filters.search)}
              onAdvanced={() => setSearchOpen(true)}
              sort={sort}
              onSort={(s) => {
                setSort(s);
                setColumnSort(null);
              }}
              count={list.length}
              columnSorted={columnSort?.column ?? null}
              mode={mode}
              onMode={setMode}
            />
            {isSearchActive(filters.search) && (
              <SearchChip label={searchLabel(filters.search, sites)} count={list.length} onClear={() => setFilters({ ...filters, search: EMPTY_SEARCH })} onEdit={() => setSearchOpen(true)} />
            )}
            {mode === "table" && (
              <ProductTable products={list} site={site} sites={sites} onOpen={open} onPreview={setPreview} onDelete={!rights || rights.update ? setRemoving : undefined} columnSort={columnSort} onColumnSort={sortColumn} />
            )}
            {/* Tuiles de la Mosaïque à l'intérieur de la carte, comme le tableau (A5 du 13/12/2026) */}
            {mode === "mosaic" && <ProductMosaic products={list} site={site} sites={sites} onOpen={open} />}
          </div>
          <ScannerDialog open={scanOpen} onOpenChange={setScanOpen} onCode={scanned} />
          <AdvancedSearchDialog open={searchOpen} onOpenChange={setSearchOpen} products={scoped} notes={notes} sites={sites} value={filters.search} onApply={(search) => setFilters({ ...filters, search })} />
        </>
      )}

      {view === "product" &&
        sheetProps &&
        (sheetKind === "page" ? <ProductSheetPage {...sheetProps} /> : <ProductSheetVisual {...sheetProps} onQuick={(a) => quick(sheetProps.product, a)} />)}

      {view === "create" && (
        <ProductCreate
          kind={creationKind}
          products={catalogue}
          sites={sites}
          company={company}
          today={today}
          // Vraies données : référence et codes-barres attribués par la base à l'enregistrement
          nextReference={backend ? "" : `PRD-0${Math.max(...catalogue.map((p) => p.id)) + 1}`}
          variantBarcode={(i) => (backend ? "" : variantBarcode(Math.max(...catalogue.map((p) => p.id)) + 1, i))}
          onCreate={create}
          onCancel={back}
          choices={backend?.choices}
        />
      )}

      <ProductPreviewDialog product={preview} sites={sites} onOpenChange={(o) => !o && setPreview(null)} onEdit={edit} onOpenSheet={open} onQuick={quick} />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={removing && hasMovements(removing) ? t("remove.archiveTitle", { name: removing.name }) : t("remove.deleteTitle", { name: removing?.name ?? "" })}
        description={backend ? t("remove.archiveTextLive") : removing && hasMovements(removing) ? t("remove.archiveText") : t("remove.deleteText")}
        danger
        requireReason={Boolean(removing && hasMovements(removing))}
        confirmLabel={removing && hasMovements(removing) ? t("remove.archive") : t("remove.delete")}
        onConfirm={(reason) => {
          if (removing) remove(removing, reason);
          setRemoving(null);
        }}
      />

      {view === "labels" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {backButton}
            <h2 className="mr-auto text-xl font-semibold">{t("labels.title")}</h2>
            <Button variant="outline" onClick={() => setLines([])} disabled={!lines.length}>
              <RotateCcwIcon />
              {t("labels.reset")}
            </Button>
            <Button onClick={() => setPrintOpen(true)} disabled={!lines.length}>
              <PrinterIcon />
              {t("labels.printCount", { n: lines.reduce((a, l) => a + l.qty, 0) })}
            </Button>
          </div>
          <LabelLayoutBar margins={margins} onMargins={setMargins} startCell={startCell} onStartCell={setStartCell} />
          <div className="grid gap-4 xl:grid-cols-[1fr_18rem]">
            <div className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-3 shadow-card">
              <LabelEntryLine products={catalogue} onAdd={addLine} showLot={options.showLot} />
              <LabelQueue
                lines={lines}
                showLot={options.showLot}
                priceOf={(l) => options.price === "none" ? null : labelPrice(l, catalogue.find((p) => p.id === l.productId)?.promo ?? 0, options.price === "promo" ? "promo" : "shop").price}
                onRemove={(uids) => setLines((xs) => xs.filter((l) => !uids.includes(l.uid)))}
              />
            </div>
            <div className="rounded-xl border bg-card p-3 shadow-card">
              <h3 className="mb-2 text-sm font-semibold">{t("labels.optionsTitle")}</h3>
              <LabelOptionsPanel options={options} onChange={setOptions} hasPromo={lines.some((l) => catalogue.find((p) => p.id === l.productId)?.promo)} />
            </div>
          </div>
          <LabelPrintWindow
            open={printOpen}
            onOpenChange={setPrintOpen}
            lines={lines}
            products={catalogue}
            options={options}
            company={company}
            startCell={startCell}
            onStartCell={setStartCell}
            margins={margins}
            onDone={(message) => toast.success(message)}
            today={today}
          />
        </>
      )}
    </div>
    </ProductsDataContext.Provider>
  );
}
