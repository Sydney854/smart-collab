"use client";

import { ArchiveIcon, ArchiveRestoreIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, LayoutGridIcon, PackageCheckIcon, PhoneIcon, ReceiptTextIcon, ShoppingCartIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { useFormatDate } from "../../lib/dates";
import { type HistoryEntry, type Supplier, type SupplierDraft, type SupplierMode, draftChanged, draftErrors } from "../../lib/suppliers";
import { money } from "../products/parts";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { Initials, Note, TypePill } from "./parts";

export const SUPPLIER_TABS = ["identity", "contact", "conditions", "history", "documents"] as const;
export type SupplierTab = (typeof SUPPLIER_TABS)[number];

type Props = {
  supplier: Supplier;
  history: HistoryEntry[];
  canEdit: boolean;
  onBack: () => void;
  onSave: (draft: SupplierDraft) => void;
  onArchive: () => void;
  onRestore: () => void;
  /** Absent : grisé « Bientôt disponible » (le filtre par fournisseur arrive au branchement) */
  onSeeProducts?: () => void;
  /** Brouillon tenu par l'écran (la flèche de retour demande confirmation s'il reste un changement) */
  draft: SupplierDraft;
  onDraft: (d: SupplierDraft) => void;
  tab: SupplierTab;
  onTab: (t: SupplierTab) => void;
};

/**
 * Fiche fournisseur (maquette validée le 14/12/2026) : carte d'identité à gauche, actions rapides,
 * 5 onglets ; on change une case puis « Ajuster » valide (même usage que la fiche produit).
 */
export function SupplierSheet({ supplier: s, history, canEdit, onBack, onSave, onArchive, onRestore, onSeeProducts, draft, onDraft, tab, onTab }: Props) {
  const t = useTranslations("ui.suppliers");
  const f = useTranslations("ui.suppliers.sheet");
  const fmt = useFormatDate();
  const [invalid, setInvalid] = useState<(keyof SupplierDraft)[]>([]);
  const pending = draftChanged(s, draft);
  const locked = !canEdit || !s.active;
  const set = <K extends keyof SupplierDraft>(k: K, v: SupplierDraft[K]) => {
    setInvalid((xs) => xs.filter((x) => x !== k));
    onDraft({ ...draft, [k]: v });
  };
  const adjust = () => {
    const errors = draftErrors(draft);
    setInvalid(errors);
    if (errors.length) return;
    onSave(draft);
  };
  const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(/\s/g, "").replace(",", ".")));
  const field = (k: keyof SupplierDraft, label: string, input: ReactNode, hint?: string) => (
    <label className="flex flex-col gap-1 text-sm" data-field={k}>
      <span className="font-medium">{label}</span>
      {input}
      {invalid.includes(k) ? <span className="text-xs text-red-strong">{f(`invalid.${k}`)}</span> : hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
  const text = (k: "name" | "taxId" | "phone" | "email" | "city" | "contactName" | "address", label: string, type = "text") =>
    field(k, label, <Input type={type} value={draft[k]} disabled={locked} aria-invalid={invalid.includes(k) || undefined} onChange={(e) => set(k, e.target.value)} />);
  const number = (k: "leadTimeDays" | "minOrder" | "paymentTermsDays", label: string, hint?: string) =>
    field(k, label, <Input inputMode="numeric" value={draft[k] ?? ""} disabled={locked} aria-invalid={invalid.includes(k) || undefined} onChange={(e) => set(k, num(e.target.value))} />, hint);
  const soon = (label: string) => (
    <label className="flex flex-col gap-1 text-sm opacity-60">
      <span className="font-medium">{label}</span>
      <Input value={t("soon")} disabled readOnly />
    </label>
  );
  const consignment = draft.mode === "consignment";
  const days = Array.from({ length: 28 }, (_, i) => i + 1);

  const fact = (label: string, value: ReactNode) => (
    <div className="flex items-center justify-between gap-3 border-t py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
  const quick = (icon: ReactNode, label: string, onClick?: () => void, href?: string) => {
    const cls = "flex flex-col items-center gap-1 rounded-xl border bg-card px-2 py-3 text-xs font-medium shadow-card [&_svg]:size-5";
    if (href)
      return (
        <a href={href} className={`${cls} hover:border-primary/60`}>
          {icon}
          {label}
        </a>
      );
    return (
      <button type="button" onClick={onClick} disabled={!onClick} title={onClick ? undefined : t("soon")} className={`${cls} enabled:hover:border-primary/60 disabled:cursor-not-allowed disabled:opacity-50`}>
        {icon}
        {label}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-4" data-testid="supplier-sheet" data-supplier={s.code}>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={onBack} data-testid="supplier-back">
          <ChevronLeftIcon />
          {f("backToDirectory")}
        </Button>
        <nav aria-label={f("breadcrumb")} className="flex items-center gap-1 text-sm text-muted-foreground">
          <span>{f("directory")}</span>
          <ChevronRightIcon className="size-3.5" />
          <span className="truncate text-foreground">{s.name}</span>
        </nav>
        <span className="flex-1" />
        {canEdit &&
          (s.active ? (
            <Button variant="outline" onClick={onArchive} data-testid="supplier-archive">
              <ArchiveIcon />
              {f("archive")}
            </Button>
          ) : (
            <Button variant="outline" onClick={onRestore} data-testid="supplier-restore">
              <ArchiveRestoreIcon />
              {f("restore")}
            </Button>
          ))}
        {canEdit && s.active && (
          <Button onClick={adjust} disabled={!pending} data-testid="supplier-adjust">
            <CheckIcon />
            {f("adjust")}
          </Button>
        )}
      </div>
      {!s.active && <Note>{f("archivedNote", { reason: s.archiveReason ?? "" })}</Note>}

      <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        <aside className="flex flex-col items-center gap-1 self-start rounded-xl border bg-card p-4 text-center shadow-card">
          <Initials supplier={s} size="lg" />
          <h2 className="mt-2 text-lg font-semibold">{s.name}</h2>
          <p className="text-sm text-muted-foreground">
            {s.code}
            {s.city ? ` · ${s.city}` : ""}
          </p>
          <div className="mt-1 flex gap-1">
            <TypePill mode={s.mode} />
            {!s.active && <span className="rounded-full bg-red-l px-2 py-0.5 text-[11px] font-semibold text-red-strong">{f("archived")}</span>}
          </div>
          <div className="mt-3 w-full text-left">
            {fact(f("phone"), s.phone || "—")}
            {fact(f("references"), s.refs)}
            {fact(f("stockSale"), money(s.stockSale))}
            {fact(f("family"), s.family || "—")}
          </div>
        </aside>

        <div className="flex min-w-0 flex-col gap-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {quick(<ShoppingCartIcon />, f("quick.order"))}
            {s.mode === "consignment" ? quick(<ReceiptTextIcon />, f("quick.monthly")) : quick(<PackageCheckIcon />, f("quick.reception"))}
            {quick(<LayoutGridIcon />, f("quick.products"), onSeeProducts)}
            {s.phone ? quick(<PhoneIcon />, f("quick.call"), undefined, `tel:${s.phone.replace(/\s/g, "")}`) : quick(<PhoneIcon />, f("quick.call"))}
          </div>

          <div className="rounded-xl border bg-card p-4 shadow-card">
            <Tabs value={tab} onValueChange={(v) => onTab(v as SupplierTab)}>
              <div className="overflow-x-auto">
                <TabsList variant="line" className="w-max">
                  {SUPPLIER_TABS.map((k) => (
                    <TabsTrigger key={k} value={k} className="flex-none" disabled={k === "documents"} data-section={k} title={k === "documents" ? t("soon") : undefined}>
                      {f(`tab.${k}`)}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>
              <TabsContent value="identity" className="pt-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  {text("name", f("name"))}
                  {field("name", f("code"), <Input value={s.code} disabled readOnly />, f("codeHint"))}
                  {field(
                    "mode",
                    f("type"),
                    <Select value={draft.mode} disabled={locked} onValueChange={(v) => onDraft({ ...draft, mode: v as SupplierMode, settlement: v === "consignment" ? (draft.settlement ?? "cession_price") : null })}>
                      <SelectTrigger className="w-full" aria-label={f("type")} data-testid="supplier-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="purchase">{t("mode.purchase")}</SelectItem>
                        <SelectItem value="consignment">{t("mode.consignment")}</SelectItem>
                      </SelectContent>
                    </Select>,
                  )}
                  {text("taxId", f("taxId"))}
                </div>
                <div className="mt-3">
                  <Note>{f("typeNote")}</Note>
                </div>
              </TabsContent>
              <TabsContent value="contact" className="pt-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  {text("phone", f("phone"), "tel")}
                  {text("email", f("email"), "email")}
                  {text("city", f("city"))}
                  {text("contactName", f("contactName"))}
                  <div className="sm:col-span-2">{text("address", f("address"))}</div>
                </div>
              </TabsContent>
              <TabsContent value="conditions" className="pt-3">
                {consignment ? (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {field(
                        "settlement",
                        f("settlement"),
                        <Select value={draft.settlement ?? "cession_price"} disabled={locked} onValueChange={(v) => set("settlement", v as SupplierDraft["settlement"])}>
                          <SelectTrigger className="w-full" aria-label={f("settlement")}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="cession_price">{f("settlementMode.cession_price")}</SelectItem>
                            <SelectItem value="sale_percent" disabled>
                              {f("settlementMode.sale_percent")}
                            </SelectItem>
                          </SelectContent>
                        </Select>,
                      )}
                      {field(
                        "settlementDay",
                        f("settlementDay"),
                        <Select value={String(draft.settlementDay ?? 0)} disabled={locked} onValueChange={(v) => set("settlementDay", Number(v) || null)}>
                          <SelectTrigger className="w-full" aria-label={f("settlementDay")}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="0">{f("lastDay")}</SelectItem>
                            {days.map((d) => (
                              <SelectItem key={d} value={String(d)}>
                                {f("dayN", { n: d })}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>,
                      )}
                      {field(
                        "paymentDueDay",
                        f("dueDay"),
                        <Select value={String(draft.paymentDueDay ?? 10)} disabled={locked} onValueChange={(v) => set("paymentDueDay", Number(v))}>
                          <SelectTrigger className="w-full" aria-label={f("dueDay")}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {days.map((d) => (
                              <SelectItem key={d} value={String(d)}>
                                {f("dueDayN", { n: d })}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>,
                      )}
                      {soon(f("balanceToPay"))}
                    </div>
                    <div className="mt-3">
                      <Note>{f("consignmentNote")}</Note>
                    </div>
                  </>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {number("leadTimeDays", f("leadTime"))}
                    {number("minOrder", f("minOrder"), "FCFA")}
                    {number("paymentTermsDays", f("paymentTerms"), f("paymentTermsHint"))}
                    {soon(f("balanceDue"))}
                  </div>
                )}
              </TabsContent>
              <TabsContent value="history" className="pt-3">
                <ul className="flex flex-col gap-2 text-sm" data-testid="supplier-history">
                  {history.map((h, i) => (
                    <li key={i} className="border-b pb-2 last:border-0">
                      <b>{fmt(new Date(h.date), "dd/MM/yyyy HH:mm")}</b> · {h.who === "system" ? f("system") : h.who} · {f(`event.${h.what}`)}
                      {h.reason ? <span className="text-muted-foreground"> · {h.reason}</span> : null}
                    </li>
                  ))}
                </ul>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
}

