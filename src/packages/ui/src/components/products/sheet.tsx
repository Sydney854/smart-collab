"use client";

import { FileTextIcon, PencilIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";
import { MOVEMENT_NATURES, type Movement, type MovementNature, type Product, DEFAULT_VAT, marginOf, variantBarcode } from "../../lib/products";
import { useIsoDate } from "../../lib/dates";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { PeriodSiteBar, type ProductPeriod, defaultPeriod, money, periodIso } from "./parts";

export const SHEET_TABS = ["identity", "prices", "variants", "stock", "supplier", "history", "documents"] as const;
export type SheetTab = (typeof SHEET_TABS)[number];

function Field({ label, children, tone = "" }: { label: string; children: ReactNode; tone?: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border bg-muted/30 px-3 py-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={`text-sm font-medium ${tone}`}>{children}</span>
    </div>
  );
}
const Fields = ({ children }: { children: ReactNode }) => <div className="grid gap-2 sm:grid-cols-2">{children}</div>;

/** Informations modifiables directement dans la fiche ; « Ajuster » les enregistre (décision du 13/12/2026) */
export type ProductPatch = Pick<Product, "name" | "family" | "subFamily" | "purchase" | "sale" | "promo" | "threshold">;
export const patchOf = (p: Product): ProductPatch => ({ name: p.name, family: p.family, subFamily: p.subFamily, purchase: p.purchase, sale: p.sale, promo: p.promo, threshold: p.threshold });
export const patchChanged = (p: Product, d: ProductPatch) => (Object.keys(d) as (keyof ProductPatch)[]).some((k) => d[k] !== p[k]);
export type SheetDraft = { draft: ProductPatch; onDraft: (d: ProductPatch) => void };

/** Case modifiable : même cadre que les cases en lecture, bordure ambrée tant que le changement n'est pas ajusté */
function EditField({ label, value, changed, onChange, numeric }: { label: string; value: string | number; changed: boolean; onChange: (v: string) => void; numeric?: boolean }) {
  return (
    <label className={`flex flex-col gap-0.5 rounded-lg border px-3 py-2 focus-within:ring-2 focus-within:ring-ring ${changed ? "border-amber bg-amber-l/40" : "bg-card"}`} data-changed={changed || undefined}>
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        {label}
        <PencilIcon aria-hidden className="size-3 opacity-60" data-editable />
      </span>
      <input
        value={value}
        inputMode={numeric ? "numeric" : undefined}
        onChange={(e) => onChange(numeric ? e.target.value.replace(/\D/g, "") : e.target.value)}
        className="bg-transparent text-sm font-medium outline-none"
        aria-label={label}
      />
    </label>
  );
}

/** Historique filtrable : période (calendrier avec raccourcis), site, nature avec compteurs */
export function ProductHistory({ movements, sites }: { movements: Movement[]; sites: string[]; today?: string }) {
  const dmy = useIsoDate();
  const t = useTranslations("ui.products");
  const [period, setPeriod] = useState<ProductPeriod>(defaultPeriod);
  const { from, to } = periodIso(period);
  const [site, setSite] = useState(-1);
  const [nature, setNature] = useState<MovementNature | "all">("all");
  const inScope = useMemo(() => movements.filter((m) => m.date >= from && m.date <= to && (site < 0 || m.site === site)), [movements, from, to, site]);
  const rows = inScope.filter((m) => nature === "all" || m.nature === nature);
  return (
    <div className="flex flex-col gap-3" data-testid="product-history">
      <PeriodSiteBar compact period={period} onPeriod={setPeriod} sites={sites} site={site} onSite={setSite} />
      <div role="group" aria-label={t("history.natures")} className="flex flex-wrap gap-1.5">
        {(["all", ...MOVEMENT_NATURES] as const).map((k) => {
          const n = k === "all" ? inScope.length : inScope.filter((m) => m.nature === k).length;
          return (
            <button
              key={k}
              type="button"
              aria-pressed={nature === k}
              onClick={() => setNature(k)}
              className="rounded-full border px-3 py-1 text-xs font-medium hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary/15 aria-pressed:text-gold-strong focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {t(`history.nature.${k}`)} ({n})
            </button>
          );
        })}
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("history.date")}</TableHead>
              <TableHead>{t("history.natureCol")}</TableHead>
              <TableHead>{t("history.ref")}</TableHead>
              <TableHead className="text-right">{t("history.qty")}</TableHead>
              <TableHead>{t("site")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length ? (
              rows.map((m) => (
                <TableRow key={m.ref}>
                  <TableCell className="tabular-nums">{dmy(m.date)}</TableCell>
                  <TableCell>{t(`history.nature.${m.nature}`)}</TableCell>
                  <TableCell className="tabular-nums">{m.ref}</TableCell>
                  <TableCell className={`text-right font-semibold tabular-nums ${m.qty < 0 ? "text-red-strong" : "text-green-strong"}`}>
                    {m.qty > 0 ? "+" : ""}
                    {m.qty}
                  </TableCell>
                  <TableCell>{sites[m.site]}</TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="py-6 text-center text-muted-foreground">
                  {t("history.empty")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/** Stock par site (tableau de l'onglet) */
export function StockBySiteTable({ product: p, sites }: { product: Product; sites: string[] }) {
  const t = useTranslations("ui.products");
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("site")}</TableHead>
            <TableHead className="text-right">{t("received")}</TableHead>
            <TableHead className="text-right">{t("sold")}</TableHead>
            <TableHead className="text-right">{t("available")}</TableHead>
            <TableHead>{t("alert")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sites.map((s, i) => (
            <TableRow key={s}>
              <TableCell className="font-medium">{s}</TableCell>
              <TableCell className="text-right tabular-nums">{p.received[i]}</TableCell>
              <TableCell className="text-right tabular-nums">{p.sold[i]}</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{p.stock[i]}</TableCell>
              <TableCell>
                {p.stock[i] <= 0 ? (
                  <span className="rounded-full bg-red-l px-2 py-0.5 text-xs text-red-strong">{t("outOfStock")}</span>
                ) : p.stock[i] <= p.threshold ? (
                  <span className="rounded-full bg-amber-l px-2 py-0.5 text-xs text-amber">{t("belowThreshold")}</span>
                ) : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** Contenu d'une rubrique de la fiche (identique dans A et D) */
export function SheetSection({ tab, product: p, sites, movements, today, edit }: { tab: SheetTab; product: Product; sites: string[]; movements: Movement[]; today: string; edit?: SheetDraft }) {
  const t = useTranslations("ui.products");
  const g = useTranslations("ui.products.genre");
  const d = edit?.draft;
  const m = marginOf(d?.purchase ?? p.purchase, d?.sale ?? p.sale);
  const text = (k: "name" | "family" | "subFamily", label: string, shown: ReactNode = p[k]) =>
    edit && d ? <EditField label={label} value={d[k]} changed={d[k] !== p[k]} onChange={(v) => edit.onDraft({ ...d, [k]: v })} /> : <Field label={label}>{shown}</Field>;
  const num = (k: "purchase" | "sale" | "promo" | "threshold", label: string, shown: ReactNode) =>
    edit && d ? <EditField numeric label={label} value={d[k] || ""} changed={d[k] !== p[k]} onChange={(v) => edit.onDraft({ ...d, [k]: Number(v) || 0 })} /> : <Field label={label}>{shown}</Field>;
  switch (tab) {
    case "identity":
      return (
        <Fields>
          {text("name", t("fields.name"))}
          <Field label={t("fields.reference")}>{p.code}</Field>
          {text("family", t("fields.category"))}
          {text("subFamily", t("fields.subCategory"))}
          <Field label={t("fields.genre")}>{p.genre === "none" ? "—" : g(p.genre)}</Field>
          <Field label={t("fields.supply")}>{p.consignment ? t("supply.consignment") : t("supply.firm")}</Field>
        </Fields>
      );
    case "prices":
      return (
        <Fields>
          {num("purchase", t("fields.purchase"), money(p.purchase))}
          {num("sale", t("fields.sale"), money(p.sale))}
          {num("promo", t("fields.promo"), p.promo ? money(p.promo) : "—")}
          <Field label={t("fields.vat")}>{DEFAULT_VAT} %</Field>
          <Field label={t("fields.unitMargin")} tone={m.unit < 0 ? "text-red-strong" : "text-green-strong"}>
            {money(m.unit)}
          </Field>
          <Field label={t("fields.marginRate")} tone={m.unit < 0 ? "text-red-strong" : "text-green-strong"}>
            {m.rate} %
          </Field>
          <Field label={t("fields.coefficient")}>× {m.coefficient.toFixed(2).replace(".", ",")}</Field>
        </Fields>
      );
    case "variants":
      return p.variants.length ? (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("variant")}</TableHead>
                <TableHead>{t("fields.barcode")}</TableHead>
                <TableHead className="text-right">{t("columns.qty")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {p.variants.map((v, i) => (
                <TableRow key={v}>
                  <TableCell>{v}</TableCell>
                  <TableCell className="font-mono tabular-nums" data-testid="variant-barcode">{variantBarcode(p.id, i)}</TableCell>
                  <TableCell className="text-right tabular-nums">{[3, 8, 2][i] ?? 0}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 py-6 text-sm text-muted-foreground">
          {t("noVariants")}
          {/* Sans déclinaison, le produit garde un seul code-barres, montré ici */}
          <span>
            {t("productBarcode")} <b className="font-mono text-foreground tabular-nums" data-testid="product-barcode">{p.barcode}</b>
          </span>
        </div>
      );
    case "stock":
      return (
        <div className="flex flex-col gap-2">
          {edit && <div className="sm:w-1/2">{num("threshold", t("create.fields.threshold"), p.threshold)}</div>}
          <StockBySiteTable product={p} sites={sites} />
        </div>
      );
    case "supplier":
      return (
        <Fields>
          <Field label={t("fields.supplier")}>{t("fictitious", { name: p.supplier })}</Field>
          <Field label={t("fields.leadTime")}>{t("days", { n: 10 })}</Field>
          <Field label={t("fields.minQty")}>12</Field>
          <Field label={t("fields.lastReceipt")}>28/11/2026</Field>
        </Fields>
      );
    case "history":
      return <ProductHistory movements={movements} sites={sites} today={today} />;
    case "documents":
      return (
        <div className="flex flex-col items-center gap-3 py-6 text-sm text-muted-foreground">
          <FileTextIcon className="size-6" />
          {t("noDocuments")}
        </div>
      );
  }
}

/** Les 7 onglets de la fiche (présentation A) */
export function ProductTabs({ product, sites, movements, today, tab, onTab, edit }: { product: Product; sites: string[]; movements: Movement[]; today: string; tab: SheetTab; onTab: (t: SheetTab) => void; edit?: SheetDraft }) {
  const t = useTranslations("ui.products.tabs");
  return (
    <Tabs value={tab} onValueChange={(v) => onTab(v as SheetTab)} className="gap-4">
      <div className="overflow-x-auto">
        <TabsList variant="line" className="w-max">
          {SHEET_TABS.map((k) => (
            <TabsTrigger key={k} value={k} className="flex-none" data-section={k}>
              {t(k)}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {SHEET_TABS.map((k) => (
        <TabsContent key={k} value={k}>
          <SheetSection tab={k} product={product} sites={sites} movements={movements} today={today} edit={edit} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
