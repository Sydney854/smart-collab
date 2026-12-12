"use client";

import { StorageScopeContext, useToast } from "@smart-collab/ui";
import { CatalogFilterBar, CatalogToolbar, DrillBanner, ProductMosaic, ProductTable } from "@smart-collab/ui/components/products/catalog";
import { LabelEntryLine, LabelLayoutBar, type LabelMargins, type LabelOptions, LabelOptionsPanel, LabelPrintWindow, LabelQueue } from "@smart-collab/ui/components/products/labels";
import { ProductsOverview, type DrillRequest } from "@smart-collab/ui/components/products/overview";
import { PeriodSiteBar, type ProductPeriod, SiteSelect, shortcutRange } from "@smart-collab/ui/components/products/parts";
import { type NewProduct, ProductCreateWizard } from "@smart-collab/ui/components/products/wizard";
import { Button } from "@smart-collab/ui/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@smart-collab/ui/components/ui/tabs";
import { useCatalogPresentation } from "@smart-collab/ui/hooks/use-catalog-presentation";
import {
  type CatalogFilters,
  DEMO_COMPANY,
  DEMO_SITES,
  EMPTY_FILTERS,
  type LabelLine,
  type Product,
  type ProductSort,
  classifyAbc,
  demoDeliveryNotes,
  demoProducts,
  filterProducts,
  labelPrice,
  rotationOf,
  scopeToSite,
  sortProducts,
} from "@smart-collab/ui/lib/products";
import { InfoIcon, PlusIcon, PrinterIcon, RotateCcwIcon, ScanBarcodeIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useContext, useMemo, useState } from "react";
import { PresentationPicker } from "./PresentationPicker";
import { ProductSheetA, ProductSheetD } from "./ProductSheets";

/** « Aujourd'hui » de la démonstration : fixe, pour des captures et des tests stables */
export const DEMO_TODAY = "2026-12-12";
type View = "overview" | "catalog" | "product" | "create" | "labels";

/**
 * Produits et stocks : écran complet sur données fictives, dans la présentation choisie par l'entreprise.
 * Connecté, la même démonstration s'affiche avec un bandeau « données fictives, rien n'est enregistré »
 * en attendant le branchement aux vraies données (demande de la cheffe de projet, 12/12/2026).
 * Rien n'est lu ni écrit dans la base : tout reste en mémoire dans le navigateur.
 */
export function ProductsScreen() {
  const scope = useContext(StorageScopeContext);
  return <ProductsDemo connected={scope !== "demo"} />;
}

function ProductsDemo({ connected }: { connected: boolean }) {
  const t = useTranslations("ui.products");
  const toast = useToast();
  const [presentation] = useCatalogPresentation();
  const terrain = presentation === "terrain";
  const [catalogue, setCatalogue] = useState<Product[]>(() => demoProducts());
  const notes = useMemo(() => demoDeliveryNotes(catalogue), [catalogue]);
  const [view, setView] = useState<View>("overview");
  const [site, setSite] = useState(-1);
  const [period, setPeriod] = useState<ProductPeriod>({ year: 2026, shortcut: "year", ...shortcutRange("year", DEMO_TODAY, 2026) });
  const [filters, setFilters] = useState<CatalogFilters>(EMPTY_FILTERS);
  const [drillLabel, setDrillLabel] = useState("");
  const [sort, setSort] = useState<ProductSort>("code");
  const [mode, setMode] = useState<"table" | "mosaic">("table");
  const [current, setCurrent] = useState<number | null>(null);
  // Étiquettes
  const [lines, setLines] = useState<LabelLine[]>([]);
  const [uid, setUid] = useState(1);
  const [options, setOptions] = useState<LabelOptions>({ showName: true, showPrice: true, priceKind: "shop", showDate: true, date: DEMO_TODAY, showCompany: true });
  const [startCell, setStartCell] = useState(0);
  const [margins, setMargins] = useState<LabelMargins>({ top: 10, left: 5, right: 5 });
  const [printOpen, setPrintOpen] = useState(false);

  const scoped = useMemo(() => scopeToSite(catalogue, site), [catalogue, site]);
  // Même ensemble que la vue d'ensemble : un site choisi s'applique au stock, à la rotation et au classement ABC
  const list = useMemo(() => sortProducts(filterProducts(scoped, filters, notes), sort, site), [scoped, filters, notes, sort, site]);
  const product = catalogue.find((p) => p.id === current) ?? null;

  const open = useCallback((p: Product) => {
    setCurrent(p.id);
    setView("product");
  }, []);
  const drill = useCallback((d: DrillRequest) => {
    setFilters({ ...EMPTY_FILTERS, drill: d.filter });
    setDrillLabel(d.label);
    setView("catalog");
  }, []);
  const addLine = (l: Omit<LabelLine, "uid">) => {
    setLines((xs) => [...xs, { ...l, uid }]);
    setUid((n) => n + 1);
  };
  function labelsFor(p: Product) {
    addLine({ productId: p.id, code: p.code, name: p.name, price: p.sale, qty: 1, lot: "", expiry: "" });
    setView("labels");
  }
  function create(values: NewProduct, print: boolean) {
    const id = Math.max(...catalogue.map((p) => p.id)) + 1;
    const received = DEMO_SITES.map((_, i) => (i === values.receivedSite ? values.received : 0));
    const sold = DEMO_SITES.map(() => 0);
    const { rate, rotation } = rotationOf(values.received, 0);
    const p: Product = {
      id,
      code: values.reference || `PRD-0${id}`,
      barcode: values.barcode,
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
      consignment: values.supply === "consignment",
      variants: values.variants,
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
    toast.success(t("create.created", { name: p.name }));
    setCurrent(id);
    if (print) {
      setLines((xs) => [...xs, { uid, productId: id, code: p.code, name: p.name, price: p.sale, qty: Math.max(1, values.received), lot: "", expiry: "" }]);
      setUid((n) => n + 1);
      setView("labels");
    } else setView("product");
  }

  const nav = (
    <Tabs value={view === "product" ? "catalog" : view === "create" ? "catalog" : view} onValueChange={(v) => setView(v as View)}>
      <div className="overflow-x-auto">
        <TabsList variant="line" className="w-max">
          <TabsTrigger value="overview" className="flex-none">{t("nav.overview")}</TabsTrigger>
          <TabsTrigger value="catalog" className="flex-none" onClick={() => setView("catalog")}>
            {t("nav.catalog")}
          </TabsTrigger>
          <TabsTrigger value="labels" className="flex-none">{t("nav.labels")}</TabsTrigger>
        </TabsList>
      </div>
    </Tabs>
  );

  const catalogHead = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="mr-auto">
        <h2 className="text-xl font-semibold">{terrain ? t("catalogTitleD") : t("catalogTitleA")}</h2>
        <p className="text-sm text-muted-foreground">{t("references", { count: list.length })}</p>
      </div>
      <SiteSelect sites={DEMO_SITES} value={site} onChange={setSite} label />
      {terrain && (
        <Button variant="outline" onClick={() => toast.info(t("scanDemo"))}>
          <ScanBarcodeIcon />
          {t("scan")}
        </Button>
      )}
      <Button onClick={() => setView("create")}>
        <PlusIcon />
        {terrain ? t("newShort") : t("newProduct")}
      </Button>
    </div>
  );

  return (
    <div className="flex flex-col gap-4" data-presentation={presentation} data-testid="products-screen">
      {connected && (
        <p role="note" data-testid="products-demo-banner" className="flex items-start gap-2 rounded-xl border border-amber/40 bg-amber-l px-3 py-2 text-sm text-amber">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          {t("connectedDemo")}
        </p>
      )}
      <PresentationPicker />
      {nav}

      {view === "overview" && (
        <>
          <div>
            <h2 className="text-xl font-semibold">{t("overview.title")}</h2>
            <p className="text-sm text-muted-foreground">{t("overview.subtitle", { products: catalogue.length, sites: DEMO_SITES.length })}</p>
          </div>
          <PeriodSiteBar period={period} onPeriod={setPeriod} sites={DEMO_SITES} site={site} onSite={setSite} today={DEMO_TODAY} years={[2026, 2025]} />
          <ProductsOverview products={scoped} sites={DEMO_SITES} onDrill={drill} onOpen={open} />
        </>
      )}

      {view === "catalog" && (
        <>
          {catalogHead}
          {filters.drill && (
            <DrillBanner
              label={drillLabel}
              count={list.length}
              onClear={() => {
                setFilters({ ...filters, drill: null });
                setDrillLabel("");
              }}
            />
          )}
          <CatalogFilterBar products={scoped} filters={filters} onChange={setFilters} count={list.length} deliveryNotes={notes} />
          {terrain ? (
            <>
              <CatalogToolbar sort={sort} onSort={setSort} />
              <ProductMosaic products={list} site={site} sites={DEMO_SITES} onOpen={open} />
            </>
          ) : (
            <>
              <CatalogToolbar sort={sort} onSort={setSort} mode={mode} onMode={setMode} />
              {mode === "table" ? <ProductTable products={list} site={site} sites={DEMO_SITES} onOpen={open} /> : <ProductMosaic products={list} site={site} sites={DEMO_SITES} onOpen={open} />}
            </>
          )}
        </>
      )}

      {view === "product" &&
        product &&
        (terrain ? (
          <ProductSheetD product={product} sites={DEMO_SITES} today={DEMO_TODAY} onBack={() => setView("catalog")} onLabels={() => labelsFor(product)} />
        ) : (
          <ProductSheetA product={product} sites={DEMO_SITES} today={DEMO_TODAY} onBack={() => setView("catalog")} />
        ))}

      {view === "create" && (
        <>
          <h2 className="text-xl font-semibold">{t("create.title")}</h2>
          <ProductCreateWizard products={catalogue} sites={DEMO_SITES} nextReference={`PRD-0${Math.max(...catalogue.map((p) => p.id)) + 1}`} onCreate={create} onCancel={() => setView("catalog")} />
        </>
      )}

      {view === "labels" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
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
          <LabelLayoutBar margins={margins} onMargins={setMargins} />
          <div className="grid gap-4 xl:grid-cols-[1fr_18rem]">
            <div className="flex flex-col gap-3 rounded-xl border bg-card p-3 shadow-card">
              <LabelEntryLine products={catalogue} onAdd={addLine} />
              <LabelQueue
                lines={lines}
                priceOf={(l) => labelPrice(l, catalogue.find((p) => p.id === l.productId)?.promo ?? 0, options.priceKind).price}
                onRemove={(uids) => setLines((xs) => xs.filter((l) => !uids.includes(l.uid)))} />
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
            company={DEMO_COMPANY}
            startCell={startCell}
            onStartCell={setStartCell}
            margins={margins}
            onDone={(message) => toast.success(message)}
          />
        </>
      )}
    </div>
  );
}
