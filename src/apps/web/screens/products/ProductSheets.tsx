"use client";

import { useToast } from "@smart-collab/ui";
import { AbcPill, Pill, ProductThumb, RotationPill, money } from "@smart-collab/ui/components/products/parts";
import { SHEET_TABS, SheetSection, ProductTabs, type SheetTab } from "@smart-collab/ui/components/products/sheet";
import { StatusBadge } from "@smart-collab/ui";
import { Button } from "@smart-collab/ui/components/ui/button";
import { type Product, demoMovements, stockStatus, totalStock } from "@smart-collab/ui/lib/products";
import { ArchiveIcon, ArrowLeftRightIcon, ChevronLeftIcon, ChevronRightIcon, PencilIcon, DiffIcon, ShoppingCartIcon, TagIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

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

/** Fiche produit, présentation A · DreamsERP : page à part, photos à gauche, 7 onglets à droite */
export function ProductSheetA({ product: p, sites, today, onBack }: { product: Product; sites: string[]; today: string; onBack: () => void }) {
  const t = useTranslations("ui.products");
  const toast = useToast();
  const [tab, setTab] = useState<SheetTab>("identity");
  const movements = useMemo(() => demoMovements(p), [p]);
  return (
    <div className="flex flex-col gap-3" data-testid="product-sheet-a">
      <Crumb name={p.name} onBack={onBack} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto min-w-0">
          <h2 className="truncate text-xl font-semibold">{p.name}</h2>
          <p className="text-sm text-muted-foreground">
            {p.code} · {p.family} / {p.subFamily}
          </p>
        </div>
        <Button variant="outline" onClick={onBack}>
          <ChevronLeftIcon />
          {t("back")}
        </Button>
        <Button variant="outline" onClick={() => toast.info(t("demoOnly"))}>
          <ArchiveIcon />
          {t("archive")}
        </Button>
        <Button onClick={() => toast.info(t("demoOnly"))}>
          <PencilIcon />
          {t("edit")}
        </Button>
      </div>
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

/** Fiche produit, présentation D · Visuel et terrain : grande photo, boutons rapides, stock par site, 7 rubriques repliées */
export function ProductSheetD({ product: p, sites, today, onBack, onLabels }: { product: Product; sites: string[]; today: string; onBack: () => void; onLabels: () => void }) {
  const t = useTranslations("ui.products");
  const tabs = useTranslations("ui.products.tabs");
  const toast = useToast();
  const movements = useMemo(() => demoMovements(p), [p]);
  const max = Math.max(1, ...p.stock);
  const quick = [
    { key: "adjust", icon: <DiffIcon />, onClick: () => toast.info(t("demoOnly")) },
    { key: "transfer", icon: <ArrowLeftRightIcon />, onClick: () => toast.info(t("demoOnly")) },
    { key: "order", icon: <ShoppingCartIcon />, onClick: () => toast.info(t("demoOnly")) },
    { key: "label", icon: <TagIcon />, onClick: onLabels },
  ] as const;
  return (
    <div className="flex flex-col gap-3" data-testid="product-sheet-d">
      <Crumb name={p.name} onBack={onBack} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <div className="overflow-hidden rounded-xl border bg-card shadow-card">
          <div className="aspect-[4/3]">
            <ProductThumb product={p} size="fill" className="[&_svg]:size-16" />
          </div>
          <div className="flex flex-col gap-1 p-4">
            <h2 className="text-2xl font-semibold">{p.name}</h2>
            <p className="text-sm text-muted-foreground">
              {p.code} · {p.family}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{money(p.sale)}</p>
            <div className="flex flex-wrap gap-1">
              <AbcPill abc={p.abc} long />
              <RotationPill rotation={p.rotation} />
              {p.consignment && <Pill className="bg-blue-l text-blue">{t("supply.consignment")}</Pill>}
            </div>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {quick.map((q) => (
              <Button key={q.key} variant="outline" className="h-16 flex-col gap-1 [&_svg]:size-5" onClick={q.onClick}>
                {q.icon}
                {t(`quick.${q.key}`)}
              </Button>
            ))}
          </div>
          <div className="rounded-xl border bg-card p-4 shadow-card">
            <h3 className="mb-3 text-sm font-semibold">{tabs("stock")}</h3>
            <ul className="flex flex-col gap-2">
              {sites.map((s, i) => (
                <li key={s} className="grid grid-cols-[5rem_1fr_3rem] items-center gap-3 text-sm">
                  <b>{s}</b>
                  <span className="h-2.5 overflow-hidden rounded-full bg-muted">
                    <span className={`block h-full rounded-full ${p.stock[i] <= 0 ? "bg-red" : p.stock[i] <= p.threshold ? "bg-amber" : "bg-green"}`} style={{ width: `${(Math.max(0, p.stock[i]) / max) * 100}%` }} />
                  </span>
                  <b className="text-right tabular-nums">{p.stock[i]}</b>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">{t("thresholdInfo", { n: p.threshold })}</p>
          </div>
        </div>
      </div>
      <details className="group rounded-xl border bg-card shadow-card" data-testid="all-sections">
        <summary className="cursor-pointer list-none px-4 py-3 font-semibold">
          <span className="inline-block transition-transform group-open:rotate-90">›</span> {t("allInfo", { n: SHEET_TABS.length })}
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
  );
}
