"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ConfirmDialog, StorageScopeContext, useBackStep, useOpenScreen, useToast } from "@smart-collab/ui";
import { type RangeValue, presetRange } from "@smart-collab/ui/components/DateRangePicker";
import { periodIso } from "@smart-collab/ui/components/products/parts";
import { SuppliersDirectory } from "@smart-collab/ui/components/suppliers/directory";
import { SuppliersOverview } from "@smart-collab/ui/components/suppliers/overview";
import { SupplierPerformance } from "@smart-collab/ui/components/suppliers/performance";
import { SupplierSheet, type SupplierTab } from "@smart-collab/ui/components/suppliers/sheet";
import { Button } from "@smart-collab/ui/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@smart-collab/ui/components/ui/dialog";
import { Input } from "@smart-collab/ui/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@smart-collab/ui/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@smart-collab/ui/components/ui/tabs";
import { DEMO_SITES } from "@smart-collab/ui/lib/products";
import {
  DEMO_HISTORY,
  type HistoryEntry,
  type Supplier,
  type SupplierDraft,
  type SupplierMode,
  applyDraft,
  blankSupplier,
  demoSuppliers,
  draftChanged,
  draftOf,
  nextSupplierCode,
  periodDays,
  withMode,
} from "@smart-collab/ui/lib/suppliers";
import { InfoIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useContext, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useCan } from "@/lib/permissions";

/** Onglets du haut : même présentation que Produits (trait foncé, texte normal) */
const TOP_TAB = "flex-none after:bg-foreground! data-active:font-medium! focus-visible:border-transparent! focus-visible:ring-0! focus-visible:outline-none! not-data-active:focus-visible:underline underline-offset-4";
type View = "overview" | "directory";
const thisMonth = (): RangeValue => ({ preset: "thisMonth", ...presetRange("thisMonth") });

/**
 * Module Fournisseurs (lot 2, étape 2 ; maquette validée le 14/12/2026) : Vue d'ensemble, Répertoire, fiche
 * et performance du fournisseur. Comme Produits, l'écran tourne sur des données fictives gardées en mémoire ;
 * connecté, un bandeau le rappelle. La base (types de fournisseur, conditions, fonctions supplier_save /
 * supplier_set_active) est prête et testée ; l'écran y sera branché à l'étape « Brancher les écrans ».
 */
export function SuppliersScreen() {
  const scope = useContext(StorageScopeContext);
  return <SuppliersDemo connected={scope !== "demo"} />;
}

function SuppliersDemo({ connected }: { connected: boolean }) {
  const t = useTranslations("ui.suppliers");
  const toast = useToast();
  const can = useCan();
  const openScreen = useOpenScreen();
  const canCreate = can("partners.create");
  const canEdit = can("partners.update");
  const [suppliers, setSuppliers] = useState<Supplier[]>(() => demoSuppliers());
  const [view, setView] = useState<View>("overview");
  const [current, setCurrent] = useState<number | null>(null);
  const [history, setHistory] = useState<Record<number, HistoryEntry[]>>({});
  const [period, setPeriod] = useState<RangeValue>(thisMonth);
  const [perfPeriod, setPerfPeriod] = useState<RangeValue>(thisMonth);
  const iso = useMemo(() => periodIso(period), [period]);
  const perfIso = useMemo(() => periodIso(perfPeriod), [perfPeriod]);
  const supplier = suppliers.find((s) => s.id === current) ?? null;
  const [draft, setDraft] = useState<SupplierDraft | null>(null);
  const [tab, setTab] = useState<SupplierTab>("identity");
  const [archiving, setArchiving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [leaving, setLeaving] = useState<null | (() => void)>(null);
  const pending = Boolean(supplier && draft && draftChanged(supplier, draft));

  const log = (id: number, entry: Omit<HistoryEntry, "date" | "who">) =>
    setHistory((h) => ({ ...h, [id]: [{ ...entry, date: new Date().toISOString(), who: t("sheet.you") }, ...(h[id] ?? [])] }));
  const open = (s: Supplier) => {
    setCurrent(s.id);
    setDraft(draftOf(s));
    setTab("identity");
    setView("directory");
  };
  /** Quitter la fiche avec un changement non validé : confirmation d'abord (comme la fiche produit) */
  const guard = (go: () => void) => (pending ? setLeaving(() => go) : go());
  const closeSheet = () => guard(() => {
    setCurrent(null);
    setDraft(null);
  });
  const goTab = (v: View) => guard(() => {
    setCurrent(null);
    setDraft(null);
    setView(v);
  });
  const save = (d: SupplierDraft) => {
    if (!supplier) return;
    const next = applyDraft(supplier, d);
    setSuppliers((xs) => xs.map((s) => (s.id === supplier.id ? next : s)));
    setDraft(draftOf(next));
    log(supplier.id, { what: "updated" });
    toast.success(t("sheet.saved", { name: next.name }));
  };
  const archive = (reason: string) => {
    if (!supplier) return;
    setSuppliers((xs) => xs.map((s) => (s.id === supplier.id ? { ...s, active: false, archiveReason: reason } : s)));
    log(supplier.id, { what: "archived", reason });
    toast.success(t("sheet.archivedToast", { name: supplier.name }));
  };
  const restore = () => {
    if (!supplier) return;
    setSuppliers((xs) => xs.map((s) => (s.id === supplier.id ? { ...s, active: true, archiveReason: undefined } : s)));
    log(supplier.id, { what: "restored" });
    toast.success(t("sheet.restoredToast", { name: supplier.name }));
  };
  const create = (v: NewSupplier) => {
    const id = Math.max(0, ...suppliers.map((s) => s.id)) + 1;
    const s = withMode({ ...blankSupplier(id, nextSupplierCode(suppliers), v.mode), name: v.name.trim(), phone: v.phone.trim(), city: v.city.trim() }, v.mode);
    setSuppliers((xs) => [...xs, s]);
    setHistory((h) => ({ ...h, [id]: [{ date: new Date().toISOString(), who: t("sheet.you"), what: "created" }] }));
    setCreating(false);
    toast.success(t("new.created", { name: s.name, code: s.code }));
    open(s);
  };

  // Flèche de retour de la fenêtre : fenêtres ouvertes d'abord, puis l'onglet précédent de la fiche, puis la fiche
  useBackStep(() => {
    if (leaving) setLeaving(null);
    else if (archiving) setArchiving(false);
    else if (creating) setCreating(false);
    else return false;
    return true;
  }, 3);
  useBackStep(() => {
    if (!supplier) return false;
    closeSheet();
    return true;
  }, 0);

  return (
    <div className="sc-page flex flex-col gap-4" data-testid="suppliers-screen">
      {connected && (
        <p role="note" data-testid="suppliers-demo-banner" className="flex items-start gap-2 rounded-xl border border-amber/40 bg-amber-l px-3 py-2 text-sm text-amber">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          {t("connectedDemo")}
        </p>
      )}
      <Tabs value={view} onValueChange={(v) => goTab(v as View)}>
        <div className="overflow-x-auto">
          <TabsList variant="line" className="w-max">
            <TabsTrigger value="overview" className={TOP_TAB}>
              {t("nav.overview")}
            </TabsTrigger>
            <TabsTrigger value="directory" className={TOP_TAB} onClick={() => view === "directory" && supplier && closeSheet()}>
              {t("nav.directory")}
            </TabsTrigger>
          </TabsList>
        </div>
      </Tabs>

      {view === "overview" && <SuppliersOverview suppliers={suppliers} period={period} onPeriod={setPeriod} periodIso={iso} onOpen={open} />}
      {view === "directory" && !supplier && <SuppliersDirectory suppliers={suppliers} days={periodDays(iso.from, iso.to)} onOpen={open} onNew={() => setCreating(true)} canCreate={canCreate} />}
      {view === "directory" && supplier && draft && (
        <>
          <SupplierSheet
            supplier={supplier}
            history={[...(history[supplier.id] ?? []), ...(supplier.id <= 12 ? DEMO_HISTORY : [])]}
            canEdit={canEdit}
            onBack={closeSheet}
            onSave={save}
            onArchive={() => setArchiving(true)}
            onRestore={restore}
            onSeeProducts={() => openScreen("stock")}
            draft={draft}
            onDraft={setDraft}
            tab={tab}
            onTab={setTab}
          />
          <SupplierPerformance supplier={supplier} sites={DEMO_SITES} period={perfPeriod} onPeriod={setPerfPeriod} periodIso={perfIso} onSeeProducts={() => openScreen("stock")} />
        </>
      )}

      <ConfirmDialog
        open={archiving}
        onOpenChange={setArchiving}
        title={t("sheet.archiveTitle", { name: supplier?.name ?? "" })}
        description={t("sheet.archiveText")}
        danger
        requireReason
        confirmLabel={t("sheet.archive")}
        onConfirm={(reason) => {
          archive(reason ?? "");
          setArchiving(false);
        }}
      />
      <ConfirmDialog
        open={leaving !== null}
        onOpenChange={(o) => !o && setLeaving(null)}
        title={t("leave.title")}
        description={t("leave.description")}
        confirmLabel={t("leave.confirm")}
        danger
        onConfirm={() => {
          const go = leaving;
          setLeaving(null);
          go?.();
        }}
      />
      <NewSupplierDialog open={creating} onOpenChange={setCreating} onCreate={create} nextCode={nextSupplierCode(suppliers)} />
    </div>
  );
}

const newSchema = z.object({
  name: z.string().trim().min(2).max(120),
  mode: z.enum(["purchase", "consignment"]),
  phone: z.string().trim().max(40),
  city: z.string().trim().max(80),
});
type NewSupplier = z.infer<typeof newSchema>;

/** Nouveau fournisseur : l'essentiel (nom, type, téléphone, ville) ; le reste se complète dans la fiche */
function NewSupplierDialog({ open, onOpenChange, onCreate, nextCode }: { open: boolean; onOpenChange: (o: boolean) => void; onCreate: (v: NewSupplier) => void; nextCode: string }) {
  const t = useTranslations("ui.suppliers");
  const form = useForm<NewSupplier>({ resolver: zodResolver(newSchema), defaultValues: { name: "", mode: "purchase", phone: "", city: "" } });
  const mode = form.watch("mode");
  const submit = form.handleSubmit((v) => {
    onCreate(v);
    form.reset();
  });
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) form.reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-lg" data-testid="supplier-new-dialog">
        <div>
          <DialogTitle className="text-lg font-semibold">{t("new.title")}</DialogTitle>
          <DialogDescription>{t("new.subtitle", { code: nextCode })}</DialogDescription>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{t("sheet.name")}</span>
            <Input {...form.register("name")} aria-invalid={Boolean(form.formState.errors.name) || undefined} autoFocus data-testid="new-name" />
            {form.formState.errors.name && <span className="text-xs text-red-strong">{t("sheet.invalid.name")}</span>}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{t("sheet.type")}</span>
            <Select value={mode} onValueChange={(v) => form.setValue("mode", v as SupplierMode)}>
              <SelectTrigger className="w-full" aria-label={t("sheet.type")} data-testid="new-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="purchase">{t("mode.purchase")}</SelectItem>
                <SelectItem value="consignment">{t("mode.consignment")}</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">{t(`new.modeHint.${mode}`)}</span>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{t("sheet.phone")}</span>
              <Input type="tel" {...form.register("phone")} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{t("sheet.city")}</span>
              <Input {...form.register("city")} />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("new.cancel")}
            </Button>
            <Button type="submit" data-testid="new-submit">
              {t("new.submit")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
