"use client";

import { FileTextIcon, ImageIcon, PlusIcon, Trash2Icon, UploadIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";
import { DEFAULT_LEAD_TIME, DEFAULT_VAT, GENRES, MOVEMENT_NATURES, type Movement, type MovementNature, type Product, type ProductDocument, VAT_RATES, checkDocument, documentMime, marginOf, saleFromCoefficient, saleFromMargin, saleFromRate, variantBarcode } from "../../lib/products";
import { useToast } from "../Toast";
import { Button } from "../ui/button";
import { useIsoDate } from "../../lib/dates";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { CURRENCY, PeriodSiteBar, type ProductPeriod, defaultPeriod, money, periodIso, useProductsData } from "./parts";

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

/** Informations modifiables directement dans la fiche ; « Ajuster » les enregistre (décisions du 13/12/2026) */
export type ProductPatch = Pick<Product, "name" | "code" | "family" | "subFamily" | "genre" | "consignment" | "supplier" | "purchase" | "sale" | "promo" | "threshold" | "maxStock" | "variants"> & {
  vat: number;
  leadTime: number;
  documents: ProductDocument[];
};
export const patchOf = (p: Product): ProductPatch => ({
  name: p.name,
  code: p.code,
  family: p.family,
  subFamily: p.subFamily,
  genre: p.genre,
  consignment: p.consignment,
  supplier: p.supplier,
  purchase: p.purchase,
  sale: p.sale,
  promo: p.promo,
  threshold: p.threshold,
  maxStock: p.maxStock,
  variants: p.variants,
  vat: p.vat ?? DEFAULT_VAT,
  leadTime: p.leadTime ?? DEFAULT_LEAD_TIME,
  documents: p.documents ?? [],
});
const same = (a: unknown, b: unknown) => (Array.isArray(a) ? JSON.stringify(a) === JSON.stringify(b) : a === b);
export const patchChanged = (p: Product, d: ProductPatch) => {
  const o = patchOf(p);
  return (Object.keys(d) as (keyof ProductPatch)[]).some((k) => !same(d[k], o[k]));
};
/** Brouillon de la fiche ; suppliers alimente la liste du champ Fournisseur */
export type SheetDraft = { draft: ProductPatch; onDraft: (d: ProductPatch) => void; suppliers?: string[] };

/** Cadre d'une case modifiable : on clique la case pour la modifier (pas de crayon, décision du 13/12/2026) ; bordure ambrée tant que le changement n'est pas ajusté */
const editFrame = (changed: boolean) =>
  `flex min-w-0 flex-col gap-0.5 rounded-lg border px-3 py-2 focus-within:border-selection focus-within:ring-2 focus-within:ring-selection/25 ${changed ? "border-amber bg-amber-l/40" : "bg-card"}`;

function EditField({ label, value, changed, onChange, numeric, list, testId }: { label: string; value: string | number; changed: boolean; onChange: (v: string) => void; numeric?: boolean; list?: string; testId?: string }) {
  return (
    <label className={editFrame(changed)} data-changed={changed || undefined} data-field={testId}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <input
        value={value}
        list={list}
        inputMode={numeric ? "numeric" : undefined}
        onChange={(e) => onChange(numeric ? e.target.value.replace(/\D/g, "") : e.target.value)}
        className="w-full min-w-0 bg-transparent text-sm font-medium outline-none"
        aria-label={label}
      />
    </label>
  );
}

function SelectField({ label, value, changed, onChange, options, testId }: { label: string; value: string; changed: boolean; onChange: (v: string) => void; options: { value: string; label: string }[]; testId?: string }) {
  return (
    <label className={editFrame(changed)} data-changed={changed || undefined} data-field={testId}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="-mx-1 bg-transparent text-sm font-medium outline-none" aria-label={label}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Case calculée qu'on peut aussi saisir (coefficient, marge, taux) : validée en quittant la case ou par Entrée, elle recalcule le prix de vente */
function DerivedField({ label, shown, suffix, onCommit, tone = "", testId }: { label: string; shown: string; suffix?: string; onCommit: (v: number) => void; tone?: string; testId?: string }) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    if (text === null) return;
    const v = Number(text.replace(/\s/g, "").replace(",", ".").replace(/[^\d.-]/g, ""));
    if (text.trim() && Number.isFinite(v)) onCommit(v);
    setText(null);
  };
  return (
    <label className={editFrame(false)} data-field={testId}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="flex items-baseline gap-1">
        <input
          value={text ?? shown}
          inputMode="decimal"
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
          className={`w-full bg-transparent text-sm font-medium outline-none ${tone}`}
          aria-label={label}
        />
        {suffix && <span className={`text-sm ${tone || "text-muted-foreground"}`}>{suffix}</span>}
      </span>
    </label>
  );
}

const ReadOnly = ({ label, children, note }: { label: string; children: ReactNode; note: string }) => (
  <div className="flex flex-col gap-0.5 rounded-lg border bg-muted/50 px-3 py-2" data-readonly>
    <span className="text-xs text-muted-foreground">
      {label} · {note}
    </span>
    <span className="text-sm font-medium text-muted-foreground">{children}</span>
  </div>
);

/** Ajout d'une déclinaison dans la fiche : attribut et valeur ; le code-barres suit sur la ligne. La quantité entre par le bon de livraison (13/12/2026) */
function AddVariant({ unit, onAdd }: { unit: string; onAdd: (label: string) => void }) {
  const t = useTranslations("ui.products");
  const tc = useTranslations("ui.products.create");
  const [row, setRow] = useState({ name: "", value: "" });
  const hint = (k: "name" | "value") => tc(`variantHints.${unit}.${k}`);
  const ok = row.name.trim() && row.value.trim();
  const add = () => {
    if (!ok) return;
    onAdd(`${row.name.trim()} : ${row.value.trim()}`);
    setRow({ name: "", value: "" });
  };
  const input = (k: "name" | "value", label: string) => (
    <label className={editFrame(false)}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <input
        value={row[k]}
        placeholder={hint(k)}
        maxLength={40}
        onChange={(e) => setRow({ ...row, [k]: e.target.value })}
        onKeyDown={(e) => e.key === "Enter" && add()}
        className="w-full min-w-0 bg-transparent text-sm font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground/70"
        aria-label={label}
        data-variant-input={k}
      />
    </label>
  );
  return (
    <div className="flex flex-wrap items-end gap-2 [&>label]:min-w-36 [&>label]:flex-1" data-testid="variant-add">
      {input("name", tc("variantName"))}
      {input("value", tc("variantValue"))}
      <Button type="button" variant="outline" onClick={add} disabled={!ok} data-testid="variant-add-button">
        <PlusIcon />
        {t("variantAdd")}
      </Button>
    </div>
  );
}

/** Dépôt de documents : PDF, JPG, PNG, 10 Mo au plus ; gardés après « Ajuster » */
function DocumentDrop({ onFiles }: { onFiles: (docs: ProductDocument[]) => void }) {
  const t = useTranslations("ui.products");
  const toast = useToast();
  const [over, setOver] = useState(false);
  const take = (files: FileList | null) => {
    if (!files?.length) return;
    const ok: ProductDocument[] = [];
    for (const f of Array.from(files)) {
      const err = checkDocument(f);
      if (err) {
        toast.error(t(`documents.${err}`, { name: f.name }));
        continue;
      }
      const mime = documentMime(f.name) ?? "application/pdf";
      // Le fichier est ouvert avec le type imposé par son extension, jamais deviné par le navigateur
      const url = typeof URL.createObjectURL === "function" ? URL.createObjectURL(new Blob([f], { type: mime })) : undefined;
      const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
      ok.push({ id, name: f.name, kind: mime === "application/pdf" ? "pdf" : "image", size: f.size, date: new Date().toISOString().slice(0, 10), url });
    }
    if (ok.length) onFiles(ok);
  };
  return (
    <label
      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-5 text-center text-sm text-muted-foreground ${over ? "border-selection bg-selection/10" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        take(e.dataTransfer.files);
      }}
      data-testid="document-drop"
    >
      <UploadIcon className="size-5" />
      <span>
        <b className="text-selection">{t("documents.drop")}</b> {t("documents.orPick")}
      </span>
      <span className="text-xs">{t("documents.hint")}</span>
      <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="sr-only" onChange={(e) => (take(e.target.files), (e.target.value = ""))} data-testid="document-input" />
    </label>
  );
}

/** Taille lisible, dans la langue de l'écran */
function useSizeLabel() {
  const t = useTranslations("ui.products.documents");
  const locale = useLocale();
  return (n: number) => (n >= 1024 * 1024 ? t("sizeMb", { n: (n / 1024 / 1024).toLocaleString(locale, { maximumFractionDigits: 1 }) }) : t("sizeKb", { n: Math.max(1, Math.round(n / 1024)) }));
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
                <TableRow key={m.id ?? m.ref}>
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
                ) : p.maxStock != null && p.stock[i] > p.maxStock ? (
                  <span className="rounded-full bg-blue-l px-2 py-0.5 text-xs text-blue" data-testid="site-overstock">{t("overstockBadge")}</span>
                ) : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** Contenu d'une rubrique de la fiche ; avec edit, toutes les informations se modifient sur place */
export function SheetSection({ tab, product: p, sites, movements, today, edit }: { tab: SheetTab; product: Product; sites: string[]; movements: Movement[]; today: string; edit?: SheetDraft }) {
  const t = useTranslations("ui.products");
  const g = useTranslations("ui.products.genre");
  const { demo, costHidden } = useProductsData();
  const supplierName = (name: string) => (demo ? t("fictitious", { name }) : name || "—");
  const dmy = useIsoDate();
  // Valeurs d'achat de démonstration ; sur les vraies données elles viendront des achats (lot 4)
  const minQty = demo ? "12" : "—";
  const lastReceipt = demo ? t("lastReceiptValue", { date: dmy("2026-11-28"), ref: "BL-1144" }) : "—";
  const sizeLabel = useSizeLabel();
  const tc = useTranslations("ui.products.create");
  const unitName = tc(`units.${p.unit ?? "piece"}`).toLowerCase();
  const d = edit?.draft;
  const o = patchOf(p);
  const vat = d?.vat ?? o.vat;
  const purchase = d?.purchase ?? p.purchase;
  const m = marginOf(purchase, d?.sale ?? p.sale, vat);
  const set = (patch: Partial<ProductPatch>) => d && edit.onDraft({ ...d, ...patch });
  const text = (k: "name" | "code" | "family" | "subFamily", label: string) =>
    d ? <EditField testId={k} label={label} value={d[k]} changed={d[k] !== o[k]} onChange={(v) => set({ [k]: v })} /> : <Field label={label}>{p[k]}</Field>;
  const num = (k: "purchase" | "sale" | "promo" | "threshold" | "leadTime", label: string, shown: ReactNode) =>
    d ? <EditField testId={k} numeric label={label} value={d[k] || ""} changed={d[k] !== o[k]} onChange={(v) => set({ [k]: Number(v) || 0 })} /> : <Field label={label}>{shown}</Field>;
  const roNote = t("readOnly");
  const marginTone = m.unit < 0 ? "text-red-strong" : "text-green-strong";
  switch (tab) {
    case "identity":
      return (
        <Fields>
          {text("name", t("fields.name"))}
          {text("code", t("fields.reference"))}
          {text("family", t("fields.category"))}
          {text("subFamily", t("fields.subCategory"))}
          {d ? (
            <SelectField testId="genre" label={t("fields.genre")} value={d.genre} changed={d.genre !== o.genre} onChange={(v) => set({ genre: v as Product["genre"] })} options={GENRES.map((x) => ({ value: x, label: x === "none" ? "—" : g(x) }))} />
          ) : (
            <Field label={t("fields.genre")}>{p.genre === "none" ? "—" : g(p.genre)}</Field>
          )}
          {d ? (
            <SelectField
              testId="supply"
              label={t("fields.supply")}
              value={d.consignment ? "consignment" : "firm"}
              changed={d.consignment !== o.consignment}
              onChange={(v) => set({ consignment: v === "consignment" })}
              options={(["firm", "consignment"] as const).map((x) => ({ value: x, label: t(`supply.${x}`) }))}
            />
          ) : (
            <Field label={t("fields.supply")}>{p.consignment ? t("supply.consignment") : t("supply.firm")}</Field>
          )}
        </Fields>
      );
    case "prices":
      return d ? (
        <div className="flex flex-col gap-2">
          <Fields>
            {!costHidden && num("purchase", t("fields.purchase"), money(p.purchase))}
            {num("sale", t("fields.sale"), money(p.sale))}
            {num("promo", t("fields.promo"), p.promo ? money(p.promo) : "—")}
            <SelectField testId="vat" label={t("fields.vat")} value={String(d.vat)} changed={d.vat !== o.vat} onChange={(v) => set({ vat: Number(v) })} options={VAT_RATES.map((r) => ({ value: String(r), label: `${r} %` }))} />
            {!costHidden && (
              <>
            <DerivedField testId="coefficient" label={t("fields.coefficient")} shown={m.coefficient.toFixed(2).replace(".", ",")} onCommit={(c) => c > 0 && set({ sale: saleFromCoefficient(purchase, c) })} />
            <DerivedField testId="unitMargin" label={t("fields.unitMargin")} shown={String(m.unit)} suffix={CURRENCY} tone={marginTone} onCommit={(u) => set({ sale: saleFromMargin(purchase, u, vat) })} />
            <DerivedField testId="marginRate" label={t("fields.marginRate")} shown={String(m.rate)} suffix="%" tone={marginTone} onCommit={(r) => set({ sale: saleFromRate(purchase, r, vat) })} />
              </>
            )}
          </Fields>
          {!costHidden && <p className="text-xs text-muted-foreground">{t("derivedHint")}</p>}
        </div>
      ) : (
        <Fields>
          {!costHidden && <Field label={t("fields.purchase")}>{money(p.purchase)}</Field>}
          <Field label={t("fields.sale")}>{money(p.sale)}</Field>
          <Field label={t("fields.promo")}>{p.promo ? money(p.promo) : "—"}</Field>
          <Field label={t("fields.vat")}>{vat} %</Field>
          {!costHidden && (
            <>
              <Field label={t("fields.unitMargin")} tone={marginTone}>
                {money(m.unit)}
              </Field>
              <Field label={t("fields.marginRate")} tone={marginTone}>
                {m.rate} %
              </Field>
              <Field label={t("fields.coefficient")}>× {m.coefficient.toFixed(2).replace(".", ",")}</Field>
            </>
          )}
        </Fields>
      );
    case "variants": {
      const variants = d?.variants ?? p.variants;
      const added = (i: number) => i >= p.variants.length;
      // Démonstration : le stock du produit (tous sites) réparti entre ses déclinaisons enregistrées
      const total = p.stock.reduce((a, q) => a + Math.max(0, q), 0);
      const n = Math.max(1, p.variants.length);
      const variantStock = (i: number) => Math.floor(total / n) + (i < total % n ? 1 : 0);
      return (
        <div className="flex flex-col gap-3">
          {variants.length ? (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("variant")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("fields.barcode")}</TableHead>
                    <TableHead className="text-right">{t("variantStock", { unit: unitName })}</TableHead>
                    {d && <TableHead className="w-10" />}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {variants.map((v, i) => (
                    <TableRow key={`${v}-${i}`} className={added(i) ? "bg-amber-l/40" : ""} data-new={added(i) || undefined}>
                      <TableCell>
                        {v}
                        {/* Téléphone : code-barres sous le nom, pour garder la colonne du stock visible */}
                        <span className="block font-mono text-xs text-muted-foreground tabular-nums sm:hidden">{variantBarcode(p.id, i)}</span>
                      </TableCell>
                      <TableCell className="hidden font-mono tabular-nums sm:table-cell" data-testid="variant-barcode">
                        {variantBarcode(p.id, i)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{added(i) ? 0 : variantStock(i)}</TableCell>
                      {d && (
                        <TableCell>
                          {added(i) && (
                            <Button type="button" variant="ghost" size="icon" aria-label={t("variantRemove")} onClick={() => set({ variants: variants.filter((_, j) => j !== i) })}>
                              <Trash2Icon />
                            </Button>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-4 text-sm text-muted-foreground">
              {t("noVariants")}
              {/* Sans déclinaison, le produit garde un seul code-barres, montré ici */}
              <span>
                {t("productBarcode")}{" "}
                <b className="font-mono text-foreground tabular-nums" data-testid="product-barcode">
                  {p.barcode}
                </b>
              </span>
            </div>
          )}
          {d && <AddVariant unit={p.unit ?? "piece"} onAdd={(label) => set({ variants: [...variants, label] })} />}
        </div>
      );
    }
    case "stock":
      return (
        <div className="flex flex-col gap-2">
          {d && (
            <div className="grid gap-2 sm:grid-cols-2">
              {num("threshold", t("create.fields.threshold"), p.threshold)}
              <EditField
                testId="maxStock"
                numeric
                label={t("create.fields.maxStock")}
                value={d.maxStock == null ? "" : String(d.maxStock)}
                changed={d.maxStock !== o.maxStock}
                onChange={(v) => set({ maxStock: v.trim() === "" ? undefined : Number(v) || 0 })}
              />
            </div>
          )}
          <StockBySiteTable product={p} sites={sites} />
        </div>
      );
    case "supplier":
      return (
        <Fields>
          {d ? (
            <>
              {/* Le fournisseur se choisit parmi ceux de l'entreprise ; on n'en crée pas ici (écran Tiers du lot 2) */}
              <SelectField
                testId="supplier"
                label={t("fields.supplier")}
                value={d.supplier}
                changed={d.supplier !== o.supplier}
                onChange={(v) => set({ supplier: v })}
                options={[...new Set([o.supplier, ...(edit?.suppliers ?? [])])].map((x) => ({ value: x, label: supplierName(x) }))}
              />
            </>
          ) : (
            <Field label={t("fields.supplier")}>{supplierName(p.supplier)}</Field>
          )}
          {num("leadTime", t("fields.leadTimeDays"), t("days", { n: o.leadTime }))}
          {d ? (
            <>
              <ReadOnly label={t("fields.minQty")} note={roNote}>{minQty}</ReadOnly>
              <ReadOnly label={t("fields.lastReceipt")} note={roNote}>{lastReceipt}</ReadOnly>
            </>
          ) : (
            <>
              <Field label={t("fields.minQty")}>{minQty}</Field>
              <Field label={t("fields.lastReceipt")}>{lastReceipt}</Field>
            </>
          )}
        </Fields>
      );
    case "history":
      return <ProductHistory movements={movements} sites={sites} today={today} />;
    case "documents": {
      const docs = d?.documents ?? o.documents;
      return (
        <div className="flex flex-col gap-3" data-testid="product-documents">
          {d && <DocumentDrop onFiles={(more) => set({ documents: [...docs, ...more] })} />}
          {docs.length ? (
            <ul className="divide-y rounded-lg border">
              {docs.map((doc) => {
                const isNew = !o.documents.some((x) => x.id === doc.id);
                return (
                  <li key={doc.id} className={`flex items-center gap-3 px-3 py-2 text-sm ${isNew ? "bg-amber-l/40" : ""}`} data-document={doc.name}>
                    {doc.kind === "pdf" ? <FileTextIcon className="size-5 shrink-0 text-red-strong" /> : <ImageIcon className="size-5 shrink-0 text-selection" />}
                    <div className="min-w-0 flex-1">
                      {doc.url ? (
                        <a href={doc.url} target="_blank" rel="noreferrer" className="truncate font-medium hover:underline">
                          {doc.name}
                        </a>
                      ) : (
                        <span className="truncate font-medium">{doc.name}</span>
                      )}
                      <span className="block text-xs text-muted-foreground">
                        {t("documents.added", { date: dmy(doc.date) })} · {sizeLabel(doc.size)}
                      </span>
                    </div>
                    {d && isNew && (
                      <Button type="button" variant="ghost" size="icon" aria-label={t("documents.remove", { name: doc.name })} onClick={() => {
                          if (doc.url) URL.revokeObjectURL(doc.url);
                          set({ documents: docs.filter((x) => x.id !== doc.id) });
                        }}
                      >
                        <Trash2Icon />
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            !d && (
              <div className="flex flex-col items-center gap-3 py-6 text-sm text-muted-foreground">
                <FileTextIcon className="size-6" />
                {t("noDocuments")}
              </div>
            )
          )}
          {d && <p className="text-xs text-muted-foreground">{t("documents.note")}</p>}
        </div>
      );
    }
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
