"use client";

import { ProductIdentity, type QuickAction, QuickActions, SiteStockBars } from "@smart-collab/ui/components/products/catalog";
import { AbcPill, ProductThumb, RotationPill, money } from "@smart-collab/ui/components/products/parts";
import { SHEET_TABS, SheetSection, ProductTabs, type SheetTab } from "@smart-collab/ui/components/products/sheet";
import { StatusBadge } from "@smart-collab/ui";
import { Button } from "@smart-collab/ui/components/ui/button";
import { type Product, demoMovements, stockStatus, totalStock } from "@smart-collab/ui/lib/products";
import { Input } from "@smart-collab/ui/components/ui/input";
import { ArchiveIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, PencilIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";

function Crumb({ name, onBack }: { name: string; onBack: () => void }) {
  const t = useTranslations("ui.products");
  return (
    <nav aria-label={t("breadcrumb")} className="flex items-center gap-1 text-sm text-muted-foreground">
      <button type="button" onClick={onBack} className="hover:text-foreground hover:underline">
        {t("nav.catalog")}
      </button>
      <ChevronRightIcon className="size-3.5" />
      <span className="truncate text-foreground">{name}</span>
    </nav>
  );
}

export type ProductPatch = Pick<Product, "name" | "purchase" | "sale" | "promo" | "threshold">;

/** Bandeau du mode Modifier (menu Action → Modifier, ou bouton Modifier de la fiche) */
function EditBanner({ product: p, onCancel, onSave }: { product: Product; onCancel: () => void; onSave: (patch: ProductPatch) => void }) {
  const t = useTranslations("ui.products");
  const [d, setD] = useState<ProductPatch>({ name: p.name, purchase: p.purchase, sale: p.sale, promo: p.promo, threshold: p.threshold });
  const num = (k: keyof ProductPatch, label: string) => (
    <label className="flex flex-col gap-1 text-xs font-medium">
      {label}
      <Input type="number" min={0} value={d[k]} onChange={(e) => setD({ ...d, [k]: Number(e.target.value) || 0 })} className="h-8" />
    </label>
  );
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-blue/40 bg-blue-l p-3" data-testid="edit-banner">
      <div className="flex flex-wrap items-center gap-2">
        <PencilIcon className="size-4 text-blue" />
        <b className="mr-auto text-sm text-blue">{t("editing")}</b>
        <Button size="sm" variant="outline" onClick={onCancel}>
          <XIcon />
          {t("cancelEdit")}
        </Button>
        <Button size="sm" onClick={() => onSave({ ...d, name: d.name.trim() || p.name })}>
          <CheckIcon />
          {t("saveEdit")}
        </Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <label className="flex flex-col gap-1 text-xs font-medium">
          {t("fields.name")}
          <Input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} className="h-8" />
        </label>
        {num("purchase", t("purchasePrice"))}
        {num("sale", t("salePrice"))}
        {num("promo", t("fields.promo"))}
        {num("threshold", t("create.fields.threshold"))}
      </div>
    </div>
  );
}

type SheetProps = {
  product: Product;
  sites: string[];
  today: string;
  onBack: () => void;
  editing: boolean;
  onEdit: (on: boolean) => void;
  onSave: (patch: ProductPatch) => void;
  onArchive: () => void;
};

function SheetHead({ onBack, onEdit, onArchive, editing, children }: { onBack: () => void; onEdit: (on: boolean) => void; onArchive: () => void; editing: boolean; children?: ReactNode }) {
  const t = useTranslations("ui.products");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="mr-auto min-w-0">{children}</div>
      <Button variant="outline" onClick={onBack}>
        <ChevronLeftIcon />
        {t("back")}
      </Button>
      <Button variant="outline" onClick={onArchive}>
        <ArchiveIcon />
        {t("archive")}
      </Button>
      {!editing && (
        <Button onClick={() => onEdit(true)}>
          <PencilIcon />
          {t("edit")}
        </Button>
      )}
    </div>
  );
}

/** Fiche produit option 1 · page DreamsERP : photos à gauche, 7 onglets à droite */
export function ProductSheetPage({ product: p, sites, today, onBack, editing, onEdit, onSave, onArchive }: SheetProps) {
  const t = useTranslations("ui.products");
  const [tab, setTab] = useState<SheetTab>("identity");
  const movements = useMemo(() => demoMovements(p), [p]);
  return (
    <div className="flex flex-col gap-3" data-testid="product-sheet-page">
      <Crumb name={p.name} onBack={onBack} />
      <SheetHead onBack={onBack} onEdit={onEdit} onArchive={onArchive} editing={editing}>
        <h2 className="truncate text-xl font-semibold">{p.name}</h2>
        <p className="text-sm text-muted-foreground">
          {p.code} · {p.family} / {p.subFamily}
        </p>
      </SheetHead>
      {editing && <EditBanner product={p} onCancel={() => onEdit(false)} onSave={onSave} />}
      <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-3 shadow-card">
          <div className="aspect-square overflow-hidden rounded-lg">
            <ProductThumb product={p} size="fill" />
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="aspect-square overflow-hidden rounded-md opacity-80">
                <ProductThumb product={p} size="fill" className="[&_svg]:size-5" />
              </div>
            ))}
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="text-muted-foreground">{t("status")}</dt>
            <dd>
              <StatusBadge status={stockStatus(p)} />
            </dd>
            <dt className="text-muted-foreground">{t("class")}</dt>
            <dd className="flex gap-1">
              <AbcPill abc={p.abc} />
              <RotationPill rotation={p.rotation} />
            </dd>
            <dt className="text-muted-foreground">{t("salePrice")}</dt>
            <dd className="font-semibold tabular-nums">{money(p.sale)}</dd>
            <dt className="text-muted-foreground">{t("totalStock")}</dt>
            <dd className="tabular-nums">{t("unitsLong", { n: totalStock(p) })}</dd>
          </dl>
        </div>
        <div className="min-w-0 rounded-xl border bg-card p-3 shadow-card">
          <ProductTabs product={p} sites={sites} movements={movements} today={today} tab={tab} onTab={setTab} />
        </div>
      </div>
    </div>
  );
}

/** Fiche produit option 2 · fiche visuelle (par défaut) : grande photo, boutons rapides, stock par site, 7 rubriques */
export function ProductSheetVisual({ product: p, sites, today, onBack, onQuick, editing, onEdit, onSave, onArchive }: SheetProps & { onQuick: (a: QuickAction) => void }) {
  const tabs = useTranslations("ui.products.tabs");
  const t = useTranslations("ui.products");
  const movements = useMemo(() => demoMovements(p), [p]);
  return (
    <div className="flex flex-col gap-3" data-testid="product-sheet-visual">
      <Crumb name={p.name} onBack={onBack} />
      <SheetHead onBack={onBack} onEdit={onEdit} onArchive={onArchive} editing={editing} />
      {editing && <EditBanner product={p} onCancel={() => onEdit(false)} onSave={onSave} />}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <div className="flex flex-col gap-3 self-start rounded-xl border bg-card p-3 shadow-card">
          <ProductIdentity product={p} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <QuickActions onAction={onQuick} />
          <div className="rounded-xl border bg-card p-4 shadow-card">
            <h3 className="mb-3 text-sm font-semibold">{tabs("stock")}</h3>
            <SiteStockBars product={p} sites={sites} />
          </div>
          <details className="group rounded-xl border bg-card shadow-card" data-testid="all-sections">
            <summary className="cursor-pointer list-none px-4 py-3 font-semibold">
              <ChevronRightIcon aria-hidden className="inline size-4 transition-transform group-open:rotate-90" /> {t("allInfo", { n: SHEET_TABS.length })}
            </summary>
            <div className="flex flex-col gap-2 px-4 pb-4">
              {SHEET_TABS.map((k) => (
                <details key={k} className="rounded-lg border" data-section={k}>
                  <summary className="cursor-pointer px-3 py-2 text-sm font-medium">{tabs(k)}</summary>
                  <div className="border-t p-3">
                    <SheetSection tab={k} product={p} sites={sites} movements={movements} today={today} />
                  </div>
                </details>
              ))}
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
