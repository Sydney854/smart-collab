"use client";

import { ArchiveIcon, ArchiveRestoreIcon, BellPlusIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, MessageSquareIcon, PhoneIcon, ShoppingCartIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { useFormatDate } from "../../lib/dates";
import { type Customer, type CustomerDraft, type HistoryEntry, DEMO_STAFF, daysInMonth, draftChanged, draftErrors, levelOf, segmentOf } from "../../lib/customers";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { Note } from "../suppliers/parts";
import { Avatar, ScoreBar, SegmentPill } from "./parts";

export const CUSTOMER_TABS = ["identity", "contact", "preferences", "history", "documents"] as const;
export type CustomerTab = (typeof CUSTOMER_TABS)[number];
const NONE = "__none";

type Props = {
  customer: Customer;
  sites: string[];
  history: HistoryEntry[];
  canEdit: boolean;
  onBack: () => void;
  onSave: (draft: CustomerDraft) => void;
  onArchive: () => void;
  onRestore: () => void;
  onFollowUp: () => void;
  draft: CustomerDraft;
  onDraft: (d: CustomerDraft) => void;
  tab: CustomerTab;
  onTab: (t: CustomerTab) => void;
};

/**
 * Fiche client (maquette validée le 15/12/2026) : carte d'identité à gauche, actions rapides, 5 onglets ;
 * on change une case puis « Ajuster » valide (même usage que les fiches produit et fournisseur).
 * Le segment se calcule seul (onglet Segmentation) : il ne se saisit pas.
 */
export function CustomerSheet({ customer: c, sites, history, canEdit, onBack, onSave, onArchive, onRestore, onFollowUp, draft, onDraft, tab, onTab }: Props) {
  const t = useTranslations("ui.customers");
  const f = useTranslations("ui.customers.sheet");
  const fmt = useFormatDate();
  const [invalid, setInvalid] = useState<(keyof CustomerDraft)[]>([]);
  const pending = draftChanged(c, draft);
  const locked = !canEdit || !c.active;
  const segment = segmentOf(c);
  const set = <K extends keyof CustomerDraft>(k: K, v: CustomerDraft[K]) => {
    setInvalid((xs) => xs.filter((x) => x !== k));
    onDraft({ ...draft, [k]: v });
  };
  const adjust = () => {
    const errors = draftErrors(draft);
    setInvalid(errors);
    if (errors.length) {
      // l'onglet de la première erreur s'ouvre, pour la montrer
      const first = errors[0];
      onTab(["phone", "whatsapp", "email", "city", "district", "address"].includes(first) ? "contact" : ["site", "usualSize", "locale"].includes(first) ? "preferences" : "identity");
      return;
    }
    onSave(draft);
  };
  const field = (k: keyof CustomerDraft, label: string, input: ReactNode, hint?: string) => (
    <label className="flex flex-col gap-1 text-sm" data-field={k}>
      <span className="font-medium">{label}</span>
      {input}
      {invalid.includes(k) ? <span className="text-xs text-red-strong">{f(`invalid.${k}`)}</span> : hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
  type TextKey = "firstName" | "lastName" | "phone" | "whatsapp" | "email" | "city" | "district" | "address" | "usualSize";
  const text = (k: TextKey, label: string, type = "text") =>
    field(k, label, <Input type={type} value={draft[k]} disabled={locked} aria-invalid={invalid.includes(k) || undefined} onChange={(e) => set(k, e.target.value)} />);
  const readOnly = (label: string, value: ReactNode, hint?: string) => (
    <div className="flex flex-col gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <div className="flex h-9 items-center rounded-md border bg-muted/50 px-3 text-muted-foreground">{value}</div>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
  const choice = (k: "site" | "manager", label: string, options: string[]) =>
    field(
      k,
      label,
      <Select value={draft[k] || NONE} disabled={locked} onValueChange={(v) => set(k, v === NONE ? "" : v)}>
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>{f("none")}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>,
    );
  const month = draft.birthMonth ?? 0;
  const birthday = field(
    "birthDay",
    f("birthday"),
    <div className="grid grid-cols-2 gap-2">
      <Select value={String(draft.birthDay ?? 0)} disabled={locked} onValueChange={(v) => set("birthDay", Number(v) || null)}>
        <SelectTrigger className="w-full" aria-label={f("birthDayLabel")} aria-invalid={invalid.includes("birthDay") || undefined}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="0">{f("dayNone")}</SelectItem>
          {Array.from({ length: month ? daysInMonth(month) : 31 }, (_, i) => i + 1).map((d) => (
            <SelectItem key={d} value={String(d)}>
              {d}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={String(month)} disabled={locked} onValueChange={(v) => onDraft({ ...draft, birthMonth: Number(v) || null, birthDay: Number(v) ? draft.birthDay : null })}>
        <SelectTrigger className="w-full" aria-label={f("birthMonthLabel")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="0">{f("monthNone")}</SelectItem>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <SelectItem key={m} value={String(m)}>
              {f(`month.${m}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>,
    f("birthdayHint"),
  );
  const consent = (k: "consentSms" | "consentWhatsapp" | "consentEmail") => (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" className="size-4 accent-primary" checked={draft[k]} disabled={locked} onChange={(e) => set(k, e.target.checked)} data-consent={k} />
      {f(`consent.${k}`)}
    </label>
  );
  const fact = (label: string, value: ReactNode) => (
    <div className="flex items-center justify-between gap-3 border-t py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
  const quick = (icon: ReactNode, label: string, onClick?: () => void, href?: string, hint?: string) => {
    const cls = "flex flex-col items-center gap-1 rounded-xl border bg-card px-2 py-3 text-center text-xs font-medium shadow-card [&_svg]:size-5";
    if (href)
      return (
        <a href={href} className={`${cls} hover:border-primary/60`}>
          {icon}
          {label}
        </a>
      );
    return (
      <button type="button" onClick={onClick} disabled={!onClick} title={onClick ? undefined : hint} className={`${cls} enabled:hover:border-primary/60 disabled:cursor-not-allowed disabled:opacity-50`}>
        {icon}
        {label}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-4" data-testid="customer-sheet" data-customer={c.code}>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={onBack} data-testid="customer-back">
          <ChevronLeftIcon />
          {f("backToDirectory")}
        </Button>
        <nav aria-label={f("breadcrumb")} className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
          <span>{f("directory")}</span>
          <ChevronRightIcon className="size-3.5 shrink-0" />
          <span className="truncate text-foreground">{c.name}</span>
        </nav>
        <span className="flex-1" />
        {canEdit &&
          (c.active ? (
            <Button variant="outline" onClick={onArchive} data-testid="customer-archive">
              <ArchiveIcon />
              {f("archive")}
            </Button>
          ) : (
            <Button variant="outline" onClick={onRestore} data-testid="customer-restore">
              <ArchiveRestoreIcon />
              {f("restore")}
            </Button>
          ))}
        {canEdit && c.active && (
          <Button onClick={adjust} disabled={!pending} data-testid="customer-adjust">
            <CheckIcon />
            {f("adjust")}
          </Button>
        )}
      </div>
      {!c.active && <Note>{f("archivedNote", { reason: c.archiveReason ?? "" })}</Note>}

      <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        <aside className="flex flex-col items-center gap-1 self-start rounded-xl border bg-card p-4 text-center shadow-card">
          <Avatar customer={c} segment={segment} size="lg" />
          <h2 className="mt-2 text-lg font-semibold">{c.name}</h2>
          <p className="text-sm text-muted-foreground">
            {c.code}
            {c.city ? ` · ${c.city}` : ""}
          </p>
          <div className="mt-1 flex flex-wrap justify-center gap-1">
            <SegmentPill segment={segment} />
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-ink-2">{f("level", { level: t(`level.${levelOf(segment)}`) })}</span>
            {!c.active && <span className="rounded-full bg-red-l px-2 py-0.5 text-[11px] font-semibold text-red-strong">{f("archived")}</span>}
          </div>
          <div className="mt-3 w-full text-left">
            {fact(f("phone"), c.phone || "—")}
            {fact(f("site"), c.site || "—")}
            {fact(f("since"), c.since)}
            {fact(f("points"), c.points)}
            {fact(f("score"), <ScoreBar value={c.score} />)}
          </div>
        </aside>

        <div className="flex min-w-0 flex-col gap-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {quick(<ShoppingCartIcon />, f("quick.sale"), undefined, undefined, f("quick.saleHint"))}
            {c.phone ? quick(<PhoneIcon />, f("quick.call"), undefined, `tel:${c.phone.replace(/\s/g, "")}`) : quick(<PhoneIcon />, f("quick.call"), undefined, undefined, f("quick.noPhone"))}
            {quick(<MessageSquareIcon />, f("quick.message"), undefined, undefined, f("quick.messageHint"))}
            {quick(<BellPlusIcon />, f("quick.followUp"), onFollowUp)}
          </div>

          <div className="rounded-xl border bg-card p-4 shadow-card">
            <Tabs value={tab} onValueChange={(v) => onTab(v as CustomerTab)}>
              <div className="overflow-x-auto">
                <TabsList variant="line" className="w-max">
                  {CUSTOMER_TABS.map((k) => (
                    <TabsTrigger key={k} value={k} className="flex-none" disabled={k === "documents"} data-section={k} title={k === "documents" ? t("soon") : undefined}>
                      {f(`tab.${k}`)}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>
              <TabsContent value="identity" className="pt-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  {text("firstName", f("firstName"))}
                  {text("lastName", f("lastName"))}
                  {readOnly(f("code"), c.code, f("codeHint"))}
                  {birthday}
                  {readOnly(f("segment"), <SegmentPill segment={segment} />, f("segmentHint"))}
                  {choice("manager", f("manager"), DEMO_STAFF)}
                </div>
                <div className="mt-3">
                  <Note>{f("segmentNote")}</Note>
                </div>
              </TabsContent>
              <TabsContent value="contact" className="pt-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  {text("phone", f("phone"), "tel")}
                  {text("whatsapp", f("whatsapp"), "tel")}
                  {text("email", f("email"), "email")}
                  {text("city", f("city"))}
                  {text("district", f("district"))}
                  {text("address", f("address"))}
                </div>
              </TabsContent>
              <TabsContent value="preferences" className="pt-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  {choice("site", f("site"), sites)}
                  {readOnly(f("families"), c.visits ? c.family : "—", f("familiesHint"))}
                  {text("usualSize", f("usualSize"))}
                  {field(
                    "locale",
                    f("locale"),
                    <Select value={draft.locale} disabled={locked} onValueChange={(v) => set("locale", v as "fr" | "en")}>
                      <SelectTrigger className="w-full" aria-label={f("locale")}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fr">{f("localeFr")}</SelectItem>
                        <SelectItem value="en">{f("localeEn")}</SelectItem>
                      </SelectContent>
                    </Select>,
                  )}
                </div>
                <fieldset className="mt-4 flex flex-col gap-2" data-testid="customer-consents">
                  <legend className="mb-1 text-sm font-semibold">{f("consents")}</legend>
                  {consent("consentSms")}
                  {consent("consentWhatsapp")}
                  {consent("consentEmail")}
                </fieldset>
                <div className="mt-3">
                  <Note>{f("consentNote")}</Note>
                </div>
              </TabsContent>
              <TabsContent value="history" className="pt-3">
                <ul className="flex flex-col gap-2 text-sm" data-testid="customer-history">
                  {history.map((h, i) => (
                    <li key={i} className="border-b pb-2 last:border-0">
                      <b>{fmt(new Date(h.date), "dd/MM/yyyy HH:mm")}</b> · {h.who === "system" ? f("system") : h.who} · {f(`event.${h.what}`, { segment: t(`segment.${segment}`) })}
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
