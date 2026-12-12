"use client";

import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon, PlusIcon, PrinterIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useMemo, useRef, useState } from "react";
import { type LabelFormat, type LabelLine, LABEL_FORMATS, type Product, expandLabels, labelPages, labelPrice, toggleSelection } from "../../lib/products";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "../ui/context-menu";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { DateField, money } from "./parts";

export type LabelOptions = { showName: boolean; showPrice: boolean; priceKind: "shop" | "promo"; showDate: boolean; date: string; showCompany: boolean };
export type LabelMargins = { top: number; left: number; right: number };

/** Une étiquette au format DreamsERP : entreprise, nom, code-barres, code · lot, péremption, date, prix */
export function LabelTag({ line, product, options, company }: { line: LabelLine; product?: Product; options: LabelOptions; company: string }) {
  const t = useTranslations("ui.products.labels");
  const { price: shown, struck } = labelPrice(line, product?.promo ?? 0, options.priceKind);
  // Bâtons du code-barres dérivés du code (démonstration : pas un vrai EAN)
  const bars = useMemo(() => [...line.code].flatMap((c) => [(c.charCodeAt(0) % 3) + 1, 1, (c.charCodeAt(0) % 2) + 1, 2]), [line.code]);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-0.5 overflow-hidden rounded-sm border border-dashed border-border bg-card p-1 text-center leading-tight text-foreground" data-label-tag>
      {options.showCompany && <span className="text-[7px] font-bold tracking-wide uppercase">{company}</span>}
      {options.showName && <span className="line-clamp-1 text-[8px] font-semibold">{line.name}</span>}
      <span aria-hidden className="flex h-5 items-stretch gap-px">
        {bars.map((w, i) => (
          <span key={i} className={i % 2 ? "bg-transparent" : "bg-foreground"} style={{ width: w }} />
        ))}
      </span>
      <span className="text-[7px] tabular-nums">
        {line.code}
        {line.lot ? ` · ${t("lot")} ${line.lot}` : ""}
      </span>
      {line.expiry && <span className="text-[7px]">{t("expiry")} {line.expiry.split("-").reverse().join("/")}</span>}
      {options.showDate && <span className="text-[7px]">{options.date.split("-").reverse().join("/")}</span>}
      {options.showPrice && (
        <span className="text-[10px] font-bold tabular-nums">
          {struck ? <s className="mr-1 font-normal opacity-60">{money(struck)}</s> : null}
          {money(shown)}
        </span>
      )}
    </div>
  );
}

/**
 * Ligne de saisie des étiquettes : produit (code ou désignation, suggestions), code et prix préremplis
 * (prix modifiable), quantité, lot, péremption, puis + ou Entrée.
 */
export function LabelEntryLine({ products, onAdd }: { products: Product[]; onAdd: (line: Omit<LabelLine, "uid">) => void }) {
  const t = useTranslations("ui.products.labels");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Product | null>(null);
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("1");
  const [lot, setLot] = useState("");
  const [expiry, setExpiry] = useState("");
  const [open, setOpen] = useState(false);
  const qtyRef = useRef<HTMLInputElement>(null);
  const productRef = useRef<HTMLInputElement>(null);
  const q = query.trim().toLowerCase();
  const suggestions = q && !picked ? products.filter((p) => `${p.code} ${p.name}`.toLowerCase().includes(q)).slice(0, 6) : [];

  function pick(p: Product) {
    setPicked(p);
    setQuery(p.name);
    setPrice(String(p.sale));
    setOpen(false);
    qtyRef.current?.focus();
    qtyRef.current?.select();
  }
  function add() {
    if (!picked) return productRef.current?.focus();
    const n = Math.max(1, Math.round(Number(qty) || 1));
    const typed = Math.max(0, Math.round(Number(price) || picked.sale));
    onAdd({ productId: picked.id, code: picked.code, name: picked.name, price: typed, customPrice: typed !== picked.sale, qty: n, lot: lot.trim(), expiry });
    setPicked(null);
    setQuery("");
    setPrice("");
    setQty("1");
    setLot("");
    setExpiry("");
    productRef.current?.focus();
  }
  const onEnter = (e: KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      add();
    }
  };
  return (
    <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[minmax(12rem,2fr)_minmax(7rem,1fr)_minmax(7rem,1fr)_5rem_minmax(6rem,1fr)_minmax(8rem,1fr)_auto]" data-testid="label-entry">
      <label className="relative col-span-2 flex flex-col gap-1 text-xs font-medium sm:col-span-1">
        {t("product")}
        <Input
          ref={productRef}
          value={query}
          placeholder={t("productHint")}
          role="combobox"
          aria-expanded={open && suggestions.length > 0}
          aria-autocomplete="list"
          onChange={(e) => {
            setQuery(e.target.value);
            setPicked(null);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (suggestions[0]) pick(suggestions[0]);
              else add();
            }
            if (e.key === "Escape") setOpen(false);
          }}
        />
        {open && suggestions.length > 0 && (
          <ul role="listbox" className="absolute top-full right-0 left-0 z-20 mt-1 max-h-60 overflow-auto rounded-lg border bg-popover p-1 shadow-lg">
            {suggestions.map((p) => (
              <li key={p.id} role="option" aria-selected={false}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)} className="flex w-full justify-between gap-3 rounded-md px-2 py-1.5 text-left text-sm font-normal hover:bg-muted">
                  <span>
                    <span className="text-muted-foreground tabular-nums">{p.code}</span> · {p.name}
                  </span>
                  <span className="tabular-nums">{money(p.sale)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium">
        {t("code")}
        <Input value={picked?.code ?? ""} readOnly tabIndex={-1} className="bg-muted/50" />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium">
        {t("price")}
        <Input type="number" min={0} step={100} value={price} onChange={(e) => setPrice(e.target.value)} onKeyDown={onEnter} />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium">
        {t("qty")}
        <Input ref={qtyRef} type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} onKeyDown={onEnter} />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium">
        {t("lotNumber")}
        <Input value={lot} onChange={(e) => setLot(e.target.value)} onKeyDown={onEnter} />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium">
        {t("expiry")}
        <DateField value={expiry} onChange={setExpiry} label={t("expiry")} className="w-full" />
      </label>
      <Button size="icon" onClick={add} aria-label={t("addLine")}>
        <PlusIcon />
      </Button>
    </div>
  );
}

/**
 * File d'impression : sélection d'une ligne au clic (Ctrl + clic pour plusieurs), suppression par la touche
 * Suppr ou par le clic droit → Supprimer. Pas de bouton corbeille.
 */
export function LabelQueue({ lines, onRemove, priceOf }: { lines: LabelLine[]; onRemove: (uids: number[]) => void; priceOf: (l: LabelLine) => number }) {
  const t = useTranslations("ui.products.labels");
  const [selected, setSelected] = useState<number[]>([]);
  const remove = (uids: number[]) => {
    if (!uids.length) return;
    onRemove(uids);
    setSelected([]);
  };
  if (!lines.length) return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{t("emptyQueue")}</p>;
  return (
    <div className="flex flex-col gap-1">
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div
            role="listbox"
            aria-multiselectable
            aria-label={t("queue")}
            tabIndex={0}
            data-testid="label-queue"
            onKeyDown={(e) => {
              if (e.key === "Delete" || e.key === "Backspace") {
                e.preventDefault();
                remove(selected);
              }
              if (e.key === "Escape") setSelected([]);
            }}
            className="overflow-x-auto rounded-lg border focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <div className="grid min-w-[36rem] grid-cols-[1fr_6rem_7rem_4rem_6rem_7rem] gap-2 border-b bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground">
              <span>{t("product")}</span>
              <span>{t("code")}</span>
              <span className="text-right">{t("price")}</span>
              <span className="text-right">{t("qty")}</span>
              <span>{t("lotNumber")}</span>
              <span>{t("expiry")}</span>
            </div>
            {lines.map((l) => (
              <div
                key={l.uid}
                role="option"
                aria-selected={selected.includes(l.uid)}
                data-label-line={l.code}
                onClick={(e) => setSelected((s) => toggleSelection(s, l.uid, e.ctrlKey || e.metaKey))}
                onContextMenu={() => !selected.includes(l.uid) && setSelected([l.uid])}
                className="grid min-w-[36rem] cursor-pointer grid-cols-[1fr_6rem_7rem_4rem_6rem_7rem] gap-2 border-b px-3 py-2 text-sm last:border-b-0 hover:bg-muted/50 aria-selected:bg-selection aria-selected:text-selection-foreground"
              >
                <span className="truncate">{l.name}</span>
                <span className="tabular-nums">{l.code}</span>
                <span className="text-right tabular-nums">{money(priceOf(l))}</span>
                <span className="text-right tabular-nums">{l.qty}</span>
                <span>{l.lot || "—"}</span>
                <span className="tabular-nums">{l.expiry ? l.expiry.split("-").reverse().join("/") : "—"}</span>
              </div>
            ))}
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem variant="destructive" disabled={!selected.length} onSelect={() => remove(selected)}>
            <Trash2Icon />
            {t("delete")}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      <p className="text-xs text-muted-foreground">{t("deleteHint")}</p>
    </div>
  );
}

/** Options d'étiquette (nom, prix boutique ou promo, date, entreprise) */
export function LabelOptionsPanel({ options, onChange, hasPromo }: { options: LabelOptions; onChange: (o: LabelOptions) => void; hasPromo: boolean }) {
  const t = useTranslations("ui.products.labels");
  const check = (key: "showName" | "showPrice" | "showDate" | "showCompany", text: string) => (
    <label className="flex items-center gap-2 text-sm">
      <Checkbox checked={options[key]} onCheckedChange={(c) => onChange({ ...options, [key]: c === true })} />
      {text}
    </label>
  );
  return (
    <div className="flex flex-col gap-2.5">
      {check("showName", t("options.name"))}
      <div className="flex flex-wrap items-center gap-2">
        {check("showPrice", t("options.price"))}
        <Select value={options.priceKind} onValueChange={(v) => onChange({ ...options, priceKind: v as "shop" | "promo" })} disabled={!options.showPrice}>
          <SelectTrigger size="sm" aria-label={t("options.priceKind")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="shop">{t("options.shop")}</SelectItem>
            <SelectItem value="promo">{t("options.promo")}</SelectItem>
          </SelectContent>
        </Select>
        {options.priceKind === "promo" && !hasPromo && <span className="rounded-full bg-amber-l px-2 py-0.5 text-xs text-amber">{t("options.noPromo")}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {check("showDate", t("options.date"))}
        <DateField value={options.date} disabled={!options.showDate} onChange={(date) => onChange({ ...options, date })} label={t("options.date")} className="h-8" />
      </div>
      {check("showCompany", t("options.company"))}
    </div>
  );
}

/** Marges de la planche (la 1ʳᵉ étiquette se choisit dans la fenêtre d'impression, format A4 : décision du 12/12/2026, A3) */
export function LabelLayoutBar({ margins, onMargins }: { margins: LabelMargins; onMargins: (m: LabelMargins) => void }) {
  const t = useTranslations("ui.products.labels");
  const mm = (key: keyof LabelMargins) => (
    <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
      {t(`margins.${key}`)}
      <Input type="number" min={0} max={30} className="h-8 w-16" value={margins[key]} onChange={(e) => onMargins({ ...margins, [key]: Math.max(0, Number(e.target.value) || 0) })} />
      {t("mm")}
    </label>
  );
  return (
    <div className="flex flex-wrap items-center justify-end gap-3 rounded-xl border bg-card p-3 shadow-card">
      <span className="mr-auto text-sm font-medium">{t("marginsTitle")}</span>
      {mm("top")}
      {mm("left")}
      {mm("right")}
    </div>
  );
}

export const DEMO_PRINTERS = [
  { id: "counter", status: "ready" },
  { id: "office", status: "ready" },
  { id: "storeroom", status: "paper" },
  { id: "pdf", status: "ready" },
] as const;
const EXPORTS = ["duplicate", "word", "excel", "pdf", "html", "xml"] as const;

/**
 * Fenêtre d'impression : l'aperçu n'apparaît qu'ici. Onglets Aperçu (zoom, pages), Imprimer
 * (imprimante et son état, A4 ou rouleau, copies), Exporter (Duplicata, Word, Excel, PDF, HTML, XML).
 */
export function LabelPrintWindow({
  open,
  onOpenChange,
  lines,
  products,
  options,
  company,
  startCell,
  onStartCell,
  margins,
  onDone,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  lines: LabelLine[];
  products: Product[];
  options: LabelOptions;
  company: string;
  startCell: number;
  onStartCell: (n: number) => void;
  margins: LabelMargins;
  onDone: (message: string) => void;
}) {
  const t = useTranslations("ui.products.labels");
  const [tab, setTab] = useState("print");
  const [zoom, setZoom] = useState<"100" | "width" | "page">("width");
  const [format, setFormat] = useState<LabelFormat>("a4");
  const [printer, setPrinter] = useState<string>(DEMO_PRINTERS[0].id);
  const [copies, setCopies] = useState(1);
  const [page, setPage] = useState(0);
  const labels = useMemo(() => expandLabels(lines), [lines]);
  const pages = useMemo(() => labelPages(labels, format, startCell), [labels, format, startCell]);
  const current = Math.min(page, pages.length - 1);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const printerInfo = DEMO_PRINTERS.find((p) => p.id === printer) ?? DEMO_PRINTERS[0];
  const printerName = (id: string) => t(`print.printers.${id}`);
  const cols = LABEL_FORMATS[format].columns;
  const sheetWidth = zoom === "100" ? "w-[595px]" : zoom === "page" ? "w-[300px]" : "w-full max-w-[640px]";
  const sheet = (cells: (LabelLine | null)[], small = false) => (
    <div
      className={`grid gap-1 bg-card shadow-card ${small ? "w-full p-1" : `${sheetWidth} mx-auto`}`}
      style={small ? { gridTemplateColumns: `repeat(${cols}, 1fr)` } : { gridTemplateColumns: `repeat(${cols}, 1fr)`, padding: `${margins.top * 2}px ${margins.right * 2}px 8px ${margins.left * 2}px` }}
    >
      {Array.from({ length: format === "a4" ? LABEL_FORMATS.a4.perPage : Math.max(1, cells.length) }, (_, i) => {
        const l = cells[i];
        return (
          <div key={i} className={format === "a4" ? "aspect-[52/30]" : "aspect-[50/30]"}>
            {l ? small ? <span className="block size-full rounded-[1px] bg-foreground/60" /> : <LabelTag line={l} product={byId.get(l.productId)} options={options} company={company} /> : <span className="block size-full rounded-sm border border-dashed border-foreground/15" />}
          </div>
        );
      })}
    </div>
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] flex-col gap-3 sm:max-w-5xl" data-testid="print-window">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PrinterIcon className="size-5" />
            {t("print.title")}
          </DialogTitle>
          <DialogDescription>{t("print.description")}</DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={setTab} className="shrink-0 gap-3">
          <TabsList>
            <TabsTrigger value="preview">{t("print.preview")}</TabsTrigger>
            <TabsTrigger value="print">{t("print.print")}</TabsTrigger>
            <TabsTrigger value="export">{t("print.export")}</TabsTrigger>
          </TabsList>
          <TabsContent value="preview" className="flex flex-wrap items-center gap-2">
            <Select value={zoom} onValueChange={(v) => setZoom(v as typeof zoom)}>
              <SelectTrigger size="sm" aria-label={t("print.zoom")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="100">100 %</SelectItem>
                <SelectItem value="width">{t("print.fitWidth")}</SelectItem>
                <SelectItem value="page">{t("print.fitPage")}</SelectItem>
              </SelectContent>
            </Select>
            <Button size="icon-sm" variant="outline" onClick={() => setPage(Math.max(0, current - 1))} disabled={current === 0} aria-label={t("print.prevPage")}>
              <ChevronLeftIcon />
            </Button>
            <span className="text-sm tabular-nums">{t("print.pageOf", { page: current + 1, pages: pages.length })}</span>
            <Button size="icon-sm" variant="outline" onClick={() => setPage(Math.min(pages.length - 1, current + 1))} disabled={current >= pages.length - 1} aria-label={t("print.nextPage")}>
              <ChevronRightIcon />
            </Button>
          </TabsContent>
          <TabsContent value="print" className="flex flex-wrap items-end gap-3">
            <Button onClick={() => onDone(t("print.sent", { printer: printerName(printerInfo.id) }))} disabled={!labels.length}>
              <PrinterIcon />
              {t("print.launch")}
            </Button>
            <label className="flex flex-col gap-1 text-xs font-medium">
              {t("print.printer")}
              <Select value={printer} onValueChange={setPrinter}>
                <SelectTrigger size="sm" className="min-w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DEMO_PRINTERS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {printerName(p.id)} · {t(`print.status.${p.status}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <span className={`rounded-full px-2 py-1 text-xs ${printerInfo.status === "ready" ? "bg-green-l text-green-strong" : "bg-amber-l text-amber"}`}>{t(`print.status.${printerInfo.status}`)}</span>
            <label className="flex flex-col gap-1 text-xs font-medium">
              {t("print.format")}
              <Select value={format} onValueChange={(v) => { setFormat(v as LabelFormat); setPage(0); }}>
                <SelectTrigger size="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="a4">{t("print.a4")}</SelectItem>
                  <SelectItem value="roll">{t("print.roll")}</SelectItem>
                </SelectContent>
              </Select>
            </label>
            {format === "a4" && (
              <label className="flex flex-col gap-1 text-xs font-medium">
                {t("startCell")}
                <span className="flex items-center gap-2">
                  <Select value={String(startCell)} onValueChange={(v) => { onStartCell(Number(v)); setPage(0); }}>
                    <SelectTrigger size="sm" className="w-20" aria-label={t("startCell")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: LABEL_FORMATS.a4.perPage }, (_, i) => (
                        <SelectItem key={i} value={String(i)}>
                          {i + 1}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span className="font-normal text-muted-foreground">{t("startCellHint", { n: startCell })}</span>
                </span>
              </label>
            )}
            <label className="flex flex-col gap-1 text-xs font-medium">
              {t("print.copies")}
              <Input type="number" min={1} max={20} className="h-8 w-20" value={copies} onChange={(e) => setCopies(Math.max(1, Number(e.target.value) || 1))} />
            </label>
          </TabsContent>
          <TabsContent value="export" className="flex flex-wrap gap-2">
            {EXPORTS.map((x) => (
              <Button key={x} size="sm" variant="outline" disabled={!labels.length} onClick={() => onDone(t("print.exported", { format: t(`print.exports.${x}`) }))}>
                <DownloadIcon />
                {t(`print.exports.${x}`)}
              </Button>
            ))}
          </TabsContent>
        </Tabs>
        <div className="grid min-h-0 flex-1 gap-3 overflow-hidden sm:grid-cols-[7rem_1fr]">
          <ol className="hidden flex-col gap-2 overflow-auto sm:flex" aria-label={t("print.pages")}>
            {pages.map((cells, i) => (
              <li key={i}>
                <button type="button" onClick={() => setPage(i)} aria-current={i === current ? "page" : undefined} className="w-full rounded-md border p-1 text-xs aria-[current=page]:ring-2 aria-[current=page]:ring-primary">
                  {sheet(cells, true)}
                  <span className="mt-1 block">{i + 1}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="min-h-[300px] overflow-auto rounded-lg bg-muted p-3" data-testid="print-sheet">
            {sheet(pages[current] ?? [])}
          </div>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t pt-2 text-xs text-muted-foreground" data-testid="print-status">
          <span>{t("print.count", { n: labels.length * copies })}</span>
          {format === "a4" && <span>{t("print.start", { n: startCell + 1 })}</span>}
          <span>{t("print.products", { n: lines.length })}</span>
          <span>{t("print.pagesCount", { n: pages.length })}</span>
          <span>{printerName(printerInfo.id)}</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}


