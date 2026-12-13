"use client";

import {
  ChevronDownIcon,
  ChevronUpIcon,
  CopyIcon,
  CrosshairIcon,
  EraserIcon,
  EyeIcon,
  FileCodeIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  GlobeIcon,
  HandIcon,
  HighlighterIcon,
  MailIcon,
  Maximize2Icon,
  MessageSquareIcon,
  Minimize2Icon,
  MousePointerIcon,
  PanelLeftIcon,
  PaperclipIcon,
  PenLineIcon,
  PlusIcon,
  PrinterIcon,
  ScanSearchIcon,
  SearchIcon,
  Settings2Icon,
  Share2Icon,
  Trash2Icon,
  TypeIcon,
  XIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, type ReactNode, useMemo, useRef, useState } from "react";
import { type LabelFormat, type LabelLine, LABEL_FORMATS, type Product, demoBarcode, expandLabels, variantBarcode, labelPages, labelPrice, toggleSelection } from "../../lib/products";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "../ui/context-menu";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { formatMoney } from "../../format";
import { useIsoDate } from "../../lib/dates";
import { DateField, money } from "./parts";

/**
 * Options d'étiquette (7e tour) : prix boutique et prix promotionnel sur deux cases qui ne peuvent pas être
 * cochées ensemble (aucune cochée = pas de prix) ; « N° de lot » décoché = ni saisie, ni colonne, ni lot imprimé.
 */
export type LabelOptions = { showName: boolean; price: "shop" | "promo" | "none"; showLot: boolean; showDate: boolean; date: string; showCompany: boolean };
/** Marges de la planche A4, en mm (la droite suit la gauche : planche centrée) */
export type LabelMargins = { top: number; left: number };

const francs = (n: number) => formatMoney(Math.round(n), "F");

/** Une étiquette (modèle du prototype) : entreprise, désignation, code-barres, puis date à gauche et prix à droite */
export function LabelTag({ line, product, options, company }: { line: LabelLine; product?: Product; options: LabelOptions; company: string }) {
  const dmy = useIsoDate();
  const t = useTranslations("ui.products.labels");
  const { price: shown, struck } = labelPrice(line, product?.promo ?? 0, options.price === "promo" ? "promo" : "shop");
  const digits = line.variant !== undefined ? variantBarcode(line.productId, line.variant) : product?.barcode || demoBarcode(line.productId);
  // Bâtons du code-barres dérivés des chiffres (démonstration : dessin, pas un vrai EAN lisible)
  const bars = useMemo(() => [...digits].flatMap((c) => [(Number(c) % 3) + 1, 1, (Number(c) % 2) + 1, 1]), [digits]);
  const lot = options.showLot && line.lot;
  return (
    <div className="flex h-full flex-col justify-between overflow-hidden rounded-[3px] border border-border/70 bg-card px-1 py-0.5 leading-tight text-foreground" data-label-tag data-paper>
      {options.showCompany && <span className="truncate text-center text-[6.5px] font-bold tracking-wide uppercase">{company}</span>}
      {options.showName && <span className="truncate text-center text-[7.5px] font-semibold">{line.name}</span>}
      <span aria-hidden className="mx-auto flex h-4 items-stretch gap-px">
        {bars.map((w, i) => (
          <span key={i} className={i % 2 ? "bg-transparent" : "bg-foreground"} style={{ width: w * 0.7 }} />
        ))}
      </span>
      <span className="text-center text-[6px] tracking-wider tabular-nums">{digits}</span>
      {(lot || line.expiry) && (
        <span className="truncate text-center text-[6px]" data-label-lot>
          {lot ? `${t("lot")} ${line.lot}` : ""}
          {lot && line.expiry ? " · " : ""}
          {line.expiry ? `${t("expiryShort")} ${dmy(line.expiry)}` : ""}
        </span>
      )}
      <span className="flex items-baseline justify-between gap-1">
        <span className="text-[6px] tabular-nums">{options.showDate ? dmy(options.date) : ""}</span>
        {options.price !== "none" && (
          <span className="text-[9px] font-bold whitespace-nowrap tabular-nums" data-label-price>
            {struck ? <s className="mr-0.5 text-[6px] font-normal opacity-60">{francs(struck)}</s> : null}
            {francs(shown)}
          </span>
        )}
      </span>
    </div>
  );
}

/**
 * Ligne de saisie des étiquettes : produit (code ou désignation, suggestions), code et prix préremplis
 * (prix modifiable), quantité, lot, péremption, puis + ou Entrée.
 */
export function LabelEntryLine({ products, onAdd, showLot = true }: { products: Product[]; onAdd: (line: Omit<LabelLine, "uid">) => void; showLot?: boolean }) {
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
    onAdd({ productId: picked.id, code: picked.code, name: picked.name, price: typed, customPrice: typed !== picked.sale, qty: n, lot: showLot ? lot.trim() : "", expiry });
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
    <div
      className={`grid grid-cols-2 items-end gap-2 ${showLot ? "sm:grid-cols-[minmax(12rem,2fr)_minmax(7rem,1fr)_minmax(7rem,1fr)_5rem_minmax(6rem,1fr)_minmax(8rem,1fr)_auto]" : "sm:grid-cols-[minmax(12rem,2fr)_minmax(7rem,1fr)_minmax(7rem,1fr)_5rem_minmax(8rem,1fr)_auto]"}`}
      data-testid="label-entry"
    >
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
      {showLot && (
        <label className="flex flex-col gap-1 text-xs font-medium">
          {t("lotNumber")}
          <Input value={lot} onChange={(e) => setLot(e.target.value)} onKeyDown={onEnter} data-testid="label-lot" />
        </label>
      )}
      <div className="flex flex-col gap-1 text-xs font-medium">
        {t("expiry")}
        <DateField future value={expiry} onChange={setExpiry} label={t("expiry")} testId="label-expiry" />
      </div>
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
export function LabelQueue({ lines, onRemove, priceOf, showLot = true }: { lines: LabelLine[]; onRemove: (uids: number[]) => void; priceOf: (l: LabelLine) => number | null; showLot?: boolean }) {
  const dmy = useIsoDate();
  const t = useTranslations("ui.products.labels");
  const cols = showLot ? "grid-cols-[1fr_6rem_7rem_4rem_6rem_7rem]" : "grid-cols-[1fr_6rem_7rem_4rem_7rem]";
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
            <div className={`grid min-w-[36rem] ${cols} gap-2 border-b bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground`}>
              <span>{t("product")}</span>
              <span>{t("code")}</span>
              <span className="text-right">{t("price")}</span>
              <span className="text-right">{t("qty")}</span>
              {showLot && <span>{t("lotNumber")}</span>}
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
                className={`grid min-w-[36rem] cursor-pointer ${cols} gap-2 border-b px-3 py-2 text-sm last:border-b-0 hover:bg-muted/50 aria-selected:bg-selection aria-selected:text-selection-foreground`}
              >
                <span className="truncate">{l.name}</span>
                <span className="tabular-nums">{l.code}</span>
                <span className="text-right tabular-nums" data-queue-price>{(() => { const v = priceOf(l); return v === null ? "—" : money(v); })()}</span>
                <span className="text-right tabular-nums">{l.qty}</span>
                {showLot && <span>{l.lot || "—"}</span>}
                <span className="tabular-nums">{l.expiry ? dmy(l.expiry) : "—"}</span>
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

/** Options d'étiquette : nom, prix boutique, prix promotionnel (jamais les deux), N° de lot, date, entreprise */
export function LabelOptionsPanel({ options, onChange, hasPromo }: { options: LabelOptions; onChange: (o: LabelOptions) => void; hasPromo: boolean }) {
  const t = useTranslations("ui.products.labels");
  const row = (checked: boolean, on: (c: boolean) => void, text: string, testId: string, extra?: ReactNode) => (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={checked} onCheckedChange={(c) => on(c === true)} data-testid={testId} />
        {text}
      </label>
      {extra}
    </div>
  );
  return (
    <div className="flex flex-col gap-2.5" data-testid="label-options">
      {row(options.showName, (c) => onChange({ ...options, showName: c }), t("options.name"), "opt-name")}
      {row(options.price === "shop", (c) => onChange({ ...options, price: c ? "shop" : "none" }), t("options.shop"), "opt-shop")}
      {row(
        options.price === "promo",
        (c) => onChange({ ...options, price: c ? "promo" : "none" }),
        t("options.promo"),
        "opt-promo",
        options.price === "promo" && !hasPromo ? <span className="rounded-full bg-amber-l px-2 py-0.5 text-xs text-amber">{t("options.noPromo")}</span> : null,
      )}
      <p className="-mt-1 pl-6 text-xs text-muted-foreground">{t("options.priceRule")}</p>
      {row(options.showLot, (c) => onChange({ ...options, showLot: c }), t("lotNumber"), "opt-lot")}
      {row(
        options.showDate,
        (c) => onChange({ ...options, showDate: c }),
        t("options.date"),
        "opt-date",
        <DateField value={options.date} disabled={!options.showDate} onChange={(date) => onChange({ ...options, date })} label={t("options.date")} className="w-36" testId="label-date" />,
      )}
      {row(options.showCompany, (c) => onChange({ ...options, showCompany: c }), t("options.company"), "opt-company")}
    </div>
  );
}

/** Nombre décimal saisi à la française (« 10,00 ») ; affiché avec 2 décimales en quittant le champ */
function DecimalInput({ value, onChange, label, testId, max }: { value: number; onChange: (n: number) => void; label: string; testId: string; max: number }) {
  const fmt = (n: number) => n.toFixed(2).replace(".", ",");
  const [text, setText] = useState(fmt(value));
  const [editing, setEditing] = useState(false);
  return (
    <Input
      inputMode="decimal"
      aria-label={label}
      data-testid={testId}
      className="h-8 w-24 bg-muted/40 text-right tabular-nums"
      value={editing ? text : fmt(value)}
      onFocus={(e) => {
        setEditing(true);
        setText(fmt(value));
        e.currentTarget.select();
      }}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value.replace(",", ".").replace(/\s/g, ""));
        if (Number.isFinite(n)) onChange(Math.min(max, Math.max(0, n)));
      }}
      onBlur={() => setEditing(false)}
    />
  );
}

/**
 * Bandeau de la planche (illustration de la cheffe de projet, 13/12/2026) : à gauche « 1ʳᵉ étiquette · Marquage »
 * (nombre de cases déjà utilisées, 0 = planche neuve, avec le plan de la planche), à droite les marges haute et gauche.
 */
export function LabelLayoutBar({ margins, onMargins, startCell, onStartCell }: { margins: LabelMargins; onMargins: (m: LabelMargins) => void; startCell: number; onStartCell: (n: number) => void }) {
  const t = useTranslations("ui.products.labels");
  const max = LABEL_FORMATS.a4.perPage - 1;
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border bg-card p-3 shadow-card" data-testid="label-layout-bar">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">{t("marking.label")}</span>
        <Input
          type="number"
          min={0}
          max={max}
          aria-label={t("marking.label")}
          data-testid="marking-input"
          className="h-8 w-20 bg-muted/40 tabular-nums"
          value={startCell}
          onChange={(e) => onStartCell(Math.min(max, Math.max(0, Math.floor(Number(e.target.value) || 0))))}
        />
        <StartCellPicker value={startCell} onChange={onStartCell} compact />
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-4 text-sm">
        {(["top", "left"] as const).map((k) => (
          <label key={k} className="flex items-center gap-2 font-medium">
            {t(`margins.${k}`)}
            <DecimalInput value={margins[k]} onChange={(n) => onMargins({ ...margins, [k]: n })} label={`${t(`margins.${k}`)} (${t("mm")})`} testId={`margin-${k}`} max={30} />
          </label>
        ))}
      </div>
    </div>
  );
}

export const DEMO_PRINTERS = [
  { id: "counter", status: "ready" },
  { id: "office", status: "ready" },
  { id: "storeroom", status: "paper" },
  { id: "pdf", status: "ready" },
] as const;
const EXPORTS = [
  ["duplicate", <CopyIcon key="d" />],
  ["word", <FileTextIcon key="w" />],
  ["excel", <FileSpreadsheetIcon key="x" />],
  ["pdf", <FileTextIcon key="p" />],
  ["html", <GlobeIcon key="h" />],
  ["xml", <FileCodeIcon key="c" />],
] as const;
const TABS = [
  ["preview", <EyeIcon key="e" />],
  ["print", <PrinterIcon key="p" />],
  ["export", <Share2Icon key="s" />],
  ["search", <SearchIcon key="r" />],
  ["annotate", <PenLineIcon key="a" />],
] as const;
type PrintTab = (typeof TABS)[number][0];
type Zoom = "100" | "width" | "page" | "two";
const MODES = [
  ["move", <HandIcon key="1" />],
  ["select", <MousePointerIcon key="2" />],
  ["target", <CrosshairIcon key="3" />],
  ["annotate", <PenLineIcon key="4" />],
  ["lasso", <ScanSearchIcon key="5" />],
  ["zoomIn", <ZoomInIcon key="6" />],
  ["zoomOut", <ZoomOutIcon key="7" />],
] as const;
const TOOLS = [
  ["highlight", <HighlighterIcon key="1" />],
  ["comment", <MessageSquareIcon key="2" />],
  ["text", <TypeIcon key="3" />],
  ["erase", <EraserIcon key="4" />],
] as const;

/** Groupe du ruban : contenu, puis sa légende en dessous (modèle du prototype) */
function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 flex-col justify-between gap-1 border-r px-3 last:border-r-0">
      <div className="flex min-h-14 items-center gap-1">{children}</div>
      <span className="text-center text-[11px] text-muted-foreground">{label}</span>
    </div>
  );
}
/** Bouton du ruban : icône au-dessus du texte */
function Tile({ icon, label, on, onClick, tone, disabled, testId, title }: { icon: ReactNode; label: string; on?: boolean; onClick?: () => void; tone?: "go"; disabled?: boolean; testId?: string; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-pressed={on}
      data-testid={testId}
      className={`flex min-w-14 flex-col items-center gap-0.5 rounded-md px-2 py-1 text-[11px] leading-tight outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40 [&_svg]:size-5 ${
        tone === "go" ? "bg-green-strong text-on-strong hover:bg-green-strong/90" : "hover:bg-muted aria-pressed:bg-blue-l aria-pressed:text-blue"
      }`}
    >
      {icon}
      <span className="max-w-20 text-center">{label}</span>
    </button>
  );
}

/**
 * Fenêtre d'impression (modèle du prototype, 7e tour) : titre et zoom, onglets Aperçu / Imprimer / Exporter /
 * Rechercher / Annoter avec un ruban de groupes légendés, miniatures des pages, planche A4 de 40 étiquettes
 * (5 × 8) sur fond gris, puis la barre d'état. Démonstration : rien n'est réellement imprimé ni envoyé.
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
  today,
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
  today: string;
}) {
  const t = useTranslations("ui.products.labels");
  const [tab, setTab] = useState<PrintTab>("print");
  const [zoom, setZoom] = useState<Zoom>("width");
  const [full, setFull] = useState(false);
  const [thumbs, setThumbs] = useState(true);
  const [format, setFormat] = useState<LabelFormat>("a4");
  const [printer, setPrinter] = useState<string>(DEMO_PRINTERS[0].id);
  const [color, setColor] = useState<"color" | "bw">("color");
  const [duplex, setDuplex] = useState(false);
  const [copies, setCopies] = useState(1);
  const [page, setPage] = useState(0);
  const [find, setFind] = useState("");
  const labels = useMemo(() => expandLabels(lines), [lines]);
  const pages = useMemo(() => labelPages(labels, format, startCell), [labels, format, startCell]);
  const current = Math.min(page, pages.length - 1);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const printerInfo = DEMO_PRINTERS.find((p) => p.id === printer) ?? DEMO_PRINTERS[0];
  const printerName = (id: string) => t(`print.printers.${id}`);
  const statusName = (s: string) => t(`print.status.${s}`);
  const cols = LABEL_FORMATS[format].columns;
  const zoomLabel = { "100": t("print.zoom100"), width: t("print.fitWidth"), page: t("print.fitPage"), two: t("print.twoPages") }[zoom];
  const q = find.trim().toLowerCase();
  const sheet = (cells: (LabelLine | null)[], n: number) => (
    <div
      key={n}
      data-sheet-page={n + 1}
      data-paper
      className={`mx-auto grid content-start gap-[3px] bg-card text-foreground shadow-lg ${format === "roll" ? "w-[220px] p-2" : zoom === "100" ? "w-[595px]" : zoom === "page" ? "w-[430px]" : zoom === "two" ? "w-[min(100%,420px)]" : "w-full max-w-[760px]"}`}
      style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, ...(format === "a4" ? { padding: `${14 + margins.top * 2}px ${10 + margins.left * 2}px 14px ${10 + margins.left * 2}px` } : {}) }}
    >
      {Array.from({ length: format === "a4" ? LABEL_FORMATS.a4.perPage : Math.max(1, cells.length) }, (_, i) => {
        const l = cells[i];
        const hit = q && l && `${l.name} ${l.code}`.toLowerCase().includes(q);
        return (
          <div key={i} className={`${format === "a4" ? "aspect-[38/21]" : "aspect-[50/30]"} ${hit ? "rounded-[3px] ring-2 ring-amber" : ""}`}>
            {l ? <LabelTag line={l} product={byId.get(l.productId)} options={options} company={company} /> : <span className="block size-full rounded-[3px] border border-dashed border-foreground/10" />}
          </div>
        );
      })}
    </div>
  );
  const ribbon: Record<PrintTab, ReactNode> = {
    preview: (
      <>
        <Group label={t("print.zoom")}>
          <Tile icon={<ZoomInIcon />} label={zoomLabel} on onClick={() => setZoom("100")} />
          <div className="flex flex-col items-start text-xs">
            {(["width", "page", "two"] as const).map((z) => (
              <button key={z} type="button" aria-pressed={zoom === z} onClick={() => setZoom(z)} className="rounded px-1.5 py-0.5 hover:bg-muted aria-pressed:font-semibold aria-pressed:text-blue">
                {{ width: t("print.fitWidth"), page: t("print.fitPage"), two: t("print.twoPages") }[z]}
              </button>
            ))}
          </div>
        </Group>
        <Group label={t("print.mode")}>
          {MODES.map(([k, icon]) => (
            <Tile key={k} icon={icon} label={t(`print.modes.${k}`)} on={k === "move"} disabled title={t("print.soon")} />
          ))}
        </Group>
        <Group label={t("print.display")}>
          <Tile icon={full ? <Minimize2Icon /> : <Maximize2Icon />} label={t("print.fullScreen")} on={full} onClick={() => setFull(!full)} />
          <Tile icon={<PanelLeftIcon />} label={t("print.thumbnails")} on={thumbs} onClick={() => setThumbs(!thumbs)} />
        </Group>
        <Group label={t("print.pages")}>
          <span className="rounded border px-2 py-0.5 text-sm tabular-nums">{current + 1}</span>
          <span className="text-sm text-muted-foreground tabular-nums">/ {pages.length}</span>
          <span className="flex flex-col">
            <Button size="icon-sm" variant="ghost" className="size-6" onClick={() => setPage(Math.max(0, current - 1))} disabled={current === 0} aria-label={t("print.prevPage")}>
              <ChevronUpIcon />
            </Button>
            <Button size="icon-sm" variant="ghost" className="size-6" onClick={() => setPage(Math.min(pages.length - 1, current + 1))} disabled={current >= pages.length - 1} aria-label={t("print.nextPage")}>
              <ChevronDownIcon />
            </Button>
          </span>
        </Group>
      </>
    ),
    print: (
      <>
        <Group label={t("print.print")}>
          <Tile icon={<PrinterIcon />} label={t("print.launch")} tone="go" disabled={!labels.length} testId="print-launch" onClick={() => onDone(t("print.sent", { printer: printerName(printerInfo.id) }))} />
        </Group>
        <Group label={t("print.printer")}>
          <div className="flex flex-col gap-1">
            <select value={printer} onChange={(e) => setPrinter(e.target.value)} aria-label={t("print.printer")} className="h-7 rounded-md border bg-card px-2 text-xs">
              {DEMO_PRINTERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {printerName(p.id)} — {statusName(p.status)}
                </option>
              ))}
            </select>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onDone(t("print.properties"))}>
              <Settings2Icon />
              {t("print.propertiesButton")}
            </Button>
          </div>
        </Group>
        <Group label={t("print.settings")}>
          <div className="flex flex-col gap-0.5 text-xs">
            {(["color", "bw"] as const).map((c) => (
              <label key={c} className="flex items-center gap-1.5">
                <input type="radio" name="sc-print-color" checked={color === c} onChange={() => setColor(c)} />
                {t(`print.${c}`)}
              </label>
            ))}
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={duplex} onChange={(e) => setDuplex(e.target.checked)} />
              {t("print.duplex")}
            </label>
          </div>
        </Group>
        <Group label={t("print.format")}>
          {(["a4", "roll"] as const).map((f) => (
            <Tile
              key={f}
              icon={<FileTextIcon />}
              label={t(`print.${f}`)}
              on={format === f}
              testId={`format-${f}`}
              onClick={() => {
                setFormat(f);
                setPage(0);
              }}
            />
          ))}
        </Group>
        {format === "a4" && (
          <Group label={t("startCell")}>
            <StartCellPicker
              value={startCell}
              onChange={(n) => {
                onStartCell(n);
                setPage(0);
              }}
            />
          </Group>
        )}
        <Group label={t("print.range")}>
          <div className="flex flex-col gap-0.5 text-xs">
            {(["all", "current", "custom"] as const).map((r) => (
              <label key={r} className={`flex items-center gap-1.5 ${r === "all" ? "" : "text-muted-foreground opacity-60"}`} title={r === "all" ? undefined : t("print.soon")}>
                <input type="radio" name="sc-print-range" checked={r === "all"} disabled={r !== "all"} readOnly />
                {t(`print.ranges.${r}`)}
                {r === "custom" && <input disabled placeholder={t("print.rangesExample")} aria-label={t("print.ranges.custom")} className="h-6 w-24 rounded border bg-card px-1.5" />}
              </label>
            ))}
          </div>
          <div className="ml-2 flex flex-col gap-1 text-xs">
            <label className="flex items-center gap-1.5">
              {t("print.copies")}
              <Input type="number" min={1} max={99} className="h-7 w-16" value={copies} onChange={(e) => setCopies(Math.max(1, Math.min(99, Number(e.target.value) || 1)))} />
            </label>
            <label className="flex items-center gap-1.5 text-muted-foreground opacity-60" title={t("print.soon")}>
              <input type="checkbox" disabled />
              {t("print.collate")}
            </label>
          </div>
        </Group>
      </>
    ),
    export: (
      <>
        <Group label={t("print.export")}>
          {EXPORTS.map(([x, icon]) => (
            <Tile key={x} icon={icon} label={t(`print.exports.${x}`)} disabled={!labels.length} onClick={() => onDone(t("print.exported", { format: t(`print.exports.${x}`) }))} />
          ))}
        </Group>
        <Group label={t("print.send")}>
          <div className="flex flex-col gap-1">
            <Button size="sm" variant="outline" className="h-7 justify-start text-xs" onClick={() => onDone(t("print.mailed"))}>
              <MailIcon />
              {t("print.mailInline")}
            </Button>
            <Button size="sm" variant="outline" className="h-7 justify-start text-xs" onClick={() => onDone(t("print.mailed"))}>
              <PaperclipIcon />
              {t("print.mailPdf")}
            </Button>
          </div>
        </Group>
        <Group label={t("print.fileName")}>
          <span className="px-1 font-mono text-xs text-muted-foreground">{t("print.fileValue", { date: today.split("-").reverse().join("") })}</span>
        </Group>
      </>
    ),
    search: (
      <Group label={t("print.searchLabel")}>
        <Input value={find} onChange={(e) => setFind(e.target.value)} placeholder={t("print.searchHint")} className="h-8 w-72" aria-label={t("print.searchLabel")} />
      </Group>
    ),
    annotate: (
      <>
        <Group label={t("print.annotation")}>
          {TOOLS.map(([k, icon]) => (
            <Tile key={k} icon={icon} label={t(`print.tools.${k}`)} disabled title={t("print.soon")} />
          ))}
        </Group>
        <Group label={t("print.goodToKnow")}>
          <span className="max-w-72 text-xs whitespace-normal text-muted-foreground">{t("print.annotationInfo")}</span>
        </Group>
      </>
    ),
  };
  const shown = zoom === "two" && format === "a4" ? [current, current + 1].filter((i) => i < pages.length) : [current];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={`flex flex-col gap-0 overflow-hidden p-0 ${full ? "h-dvh max-h-dvh w-screen max-w-none rounded-none sm:max-w-none" : "max-h-[94dvh] sm:max-w-6xl"}`}
        data-testid="print-window"
      >
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <FileTextIcon className="size-4 text-muted-foreground" />
          <DialogTitle className="mr-auto text-sm font-semibold">{t("print.title")}</DialogTitle>
          <DialogDescription className="sr-only">{t("print.description")}</DialogDescription>
          <span className="text-xs text-muted-foreground tabular-nums" data-testid="print-zoom">
            {zoomLabel}
          </span>
          <Button size="icon-sm" variant="ghost" aria-label={t("print.close")} onClick={() => onOpenChange(false)}>
            <XIcon />
          </Button>
        </div>
        <div role="tablist" aria-label={t("print.title")} className="flex gap-1 overflow-x-auto border-b px-2">
          {TABS.map(([k, icon]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              data-print-tab={k}
              className="flex shrink-0 items-center gap-1.5 border-b-2 border-transparent px-3 py-2 text-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-selected:border-blue aria-selected:font-semibold aria-selected:text-blue [&_svg]:size-4"
            >
              {icon}
              {t(`print.tabs.${k}`)}
            </button>
          ))}
        </div>
        <div className="flex shrink-0 overflow-x-auto border-b bg-card py-2" data-testid="print-ribbon">
          {ribbon[tab]}
        </div>
        <div className="flex min-h-0 flex-1 overflow-hidden bg-muted">
          {thumbs && (
            <ol className="hidden w-20 shrink-0 flex-col gap-2 overflow-auto border-r bg-card p-2 sm:flex" aria-label={t("print.pages")}>
              {pages.map((_, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => setPage(i)}
                    aria-current={i === current ? "page" : undefined}
                    aria-label={t("print.pageN", { n: i + 1 })}
                    className="flex aspect-[21/29.7] w-full items-end justify-center rounded border bg-card pb-1 text-xs font-bold aria-[current=page]:ring-2 aria-[current=page]:ring-blue"
                  >
                    {i + 1}
                  </button>
                </li>
              ))}
            </ol>
          )}
          <div className="min-h-[320px] flex-1 overflow-auto p-4" data-testid="print-sheet">
            <div className={zoom === "two" ? "flex flex-wrap items-start justify-center gap-4" : ""}>{shown.map((i) => sheet(pages[i] ?? [], i))}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-3 py-2 text-xs text-muted-foreground" data-testid="print-status">
          <span>
            {t("print.statusLine", { labels: labels.length * copies, products: lines.length, pages: pages.length, format: format === "a4" ? "A4" : t("print.rollShort") })}
            {format === "a4" && startCell > 0 ? ` · ${t("print.start", { n: startCell + 1 })}` : ""}
          </span>
          <span className="ml-auto">
            {t("print.printer")} : <b className="text-foreground">{printerName(printerInfo.id)}</b> ({statusName(printerInfo.status)})
          </span>
          {color === "bw" || duplex ? <span>{[color === "bw" ? t("print.bw") : "", duplex ? t("print.duplex") : ""].filter(Boolean).join(" · ")}</span> : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Entrée de marquage de la planche A4 (demande du 13/12/2026) : un plan de la planche (5 × 8) où l'on clique
 * la première case libre ; les cases d'avant sont marquées « déjà utilisées » et restent vides à l'impression.
 */
export function StartCellPicker({ value, onChange, compact }: { value: number; onChange: (n: number) => void; compact?: boolean }) {
  const t = useTranslations("ui.products.labels");
  const { columns, perPage } = LABEL_FORMATS.a4;
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-1 text-xs">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" className="flex h-8 items-center gap-2 rounded-md border bg-card px-2 hover:bg-muted" data-testid={compact ? "start-cell-plan" : "start-cell"} aria-label={t("marking.open", { n: value + 1 })}>
            <span aria-hidden className="grid grid-cols-5 gap-px">
              {Array.from({ length: 10 }, (_, i) => (
                <span key={i} className={`size-1.5 rounded-[1px] ${i < Math.min(value, 10) ? "bg-muted-foreground/40" : i === value ? "bg-selection" : "border border-border"}`} />
              ))}
            </span>
            <span className="font-medium">{t("print.cell", { n: value + 1 })}</span>
            <ChevronDownIcon className="size-3.5 opacity-60" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-72" align="start" data-testid="start-cell-picker">
          <p className="text-sm font-semibold">{t("marking.title")}</p>
          <p className="mb-2 text-xs text-muted-foreground">{t("marking.hint")}</p>
          <div role="grid" aria-label={t("marking.title")} className="grid gap-1 rounded-md border bg-muted/40 p-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: perPage }, (_, i) => {
              const used = i < value;
              const first = i === value;
              return (
                <button
                  key={i}
                  type="button"
                  role="gridcell"
                  aria-selected={first}
                  aria-label={used ? t("marking.used", { n: i + 1 }) : t("print.cell", { n: i + 1 })}
                  data-cell={i + 1}
                  data-used={used || undefined}
                  onClick={() => {
                    onChange(i);
                    setOpen(false);
                  }}
                  className={`flex h-6 items-center justify-center rounded-[3px] text-[10px] tabular-nums focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                    first ? "bg-selection font-bold text-selection-foreground" : used ? "bg-muted-foreground/25 text-muted-foreground line-through" : "border bg-card hover:border-primary"
                  }`}
                >
                  {first ? t("marking.first") : i + 1}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span aria-hidden className="size-2.5 rounded-[2px] bg-muted-foreground/25" />
              {t("marking.legend")}
            </span>
            <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={value === 0} onClick={() => onChange(0)}>
              {t("marking.reset")}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      {!compact && <span className="text-muted-foreground">{t("startCellHint", { n: value })}</span>}
    </div>
  );
}
