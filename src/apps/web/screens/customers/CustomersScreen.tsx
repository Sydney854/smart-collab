"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ConfirmDialog, StorageScopeContext, useBackStep, useToast } from "@smart-collab/ui";
import { type RangeValue, presetRange } from "@smart-collab/ui/components/DateRangePicker";
import { CustomersDirectory } from "@smart-collab/ui/components/customers/directory";
import { CustomersFollowUps } from "@smart-collab/ui/components/customers/followups";
import { CustomersOverview } from "@smart-collab/ui/components/customers/overview";
import { CustomerPerformance } from "@smart-collab/ui/components/customers/performance";
import { CustomersSegmentation } from "@smart-collab/ui/components/customers/segmentation";
import { CustomerSheet, type CustomerTab } from "@smart-collab/ui/components/customers/sheet";
import { periodIso } from "@smart-collab/ui/components/products/parts";
import { Button } from "@smart-collab/ui/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@smart-collab/ui/components/ui/dialog";
import { Input } from "@smart-collab/ui/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@smart-collab/ui/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@smart-collab/ui/components/ui/tabs";
import {
  type Customer,
  type CustomerDraft,
  DEMO_STAFF,
  type FollowUpTask,
  type HistoryEntry,
  type Priority,
  type Segment,
  TARGETS,
  type Target,
  applyDraft,
  blankCustomer,
  demoCustomers,
  demoTasks,
  draftChanged,
  draftOf,
  fullName,
  nextCustomerCode,
  periodDays,
} from "@smart-collab/ui/lib/customers";
import { DEMO_SITES } from "@smart-collab/ui/lib/products";
import { format } from "date-fns";
import { InfoIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useContext, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useCan } from "@/lib/permissions";

/** Onglets du haut : même présentation que Produits et Fournisseurs */
const TOP_TAB = "flex-none after:bg-foreground! data-active:font-medium! focus-visible:border-transparent! focus-visible:ring-0! focus-visible:outline-none! not-data-active:focus-visible:underline underline-offset-4";
const VIEWS = ["overview", "directory", "segmentation", "followups"] as const;
type View = (typeof VIEWS)[number];
const thisMonth = (): RangeValue => ({ preset: "thisMonth", ...presetRange("thisMonth") });
const DEMO_HISTORY: HistoryEntry[] = [
  { date: "2026-12-12T16:05", who: "Estelle N.", what: "phone" },
  { date: "2026-11-02T11:20", who: "system", what: "segment" },
  { date: "2025-03-14T10:02", who: "Hervé T.", what: "created" },
];

/**
 * Module Clients (lot 2, étape 3 ; maquette validée le 15/12/2026, sans le sous-onglet Affaires) : Vue d'ensemble,
 * Répertoire avec fiche et performance, Segmentation, Relances et tâches. Comme Produits et Fournisseurs, l'écran tourne
 * sur des données fictives gardées en mémoire ; connecté, un bandeau le rappelle. La base (fonctions customer_save /
 * customer_set_active) est prête et testée ; l'écran y sera branché à l'étape « Brancher les écrans ».
 */
export function CustomersScreen() {
  const scope = useContext(StorageScopeContext);
  return <CustomersDemo connected={scope !== "demo"} />;
}

function CustomersDemo({ connected }: { connected: boolean }) {
  const t = useTranslations("ui.customers");
  const toast = useToast();
  const can = useCan();
  const canCreate = can("partners.create");
  const canEdit = can("partners.update");
  const [today] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const month = Number(today.slice(5, 7));
  const [customers, setCustomers] = useState<Customer[]>(() => demoCustomers(DEMO_SITES, month));
  const [tasks, setTasks] = useState<FollowUpTask[]>(demoTasks);
  const [view, setView] = useState<View>("overview");
  const [segment, setSegment] = useState<Segment | "all">("all");
  const [target, setTarget] = useState<Target>("atRisk");
  const [current, setCurrent] = useState<number | null>(null);
  const [history, setHistory] = useState<Record<number, HistoryEntry[]>>({});
  const [period, setPeriod] = useState<RangeValue>(thisMonth);
  const [perfPeriod, setPerfPeriod] = useState<RangeValue>(thisMonth);
  const iso = useMemo(() => periodIso(period), [period]);
  const perfIso = useMemo(() => periodIso(perfPeriod), [perfPeriod]);
  const customer = customers.find((c) => c.id === current) ?? null;
  const [draft, setDraft] = useState<CustomerDraft | null>(null);
  const [tab, setTab] = useState<CustomerTab>("identity");
  const [archiving, setArchiving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTask, setNewTask] = useState(false);
  const [leaving, setLeaving] = useState<null | (() => void)>(null);
  const pending = Boolean(customer && draft && draftChanged(customer, draft));

  const log = (id: number, entry: Omit<HistoryEntry, "date" | "who">) =>
    setHistory((h) => ({ ...h, [id]: [{ ...entry, date: new Date().toISOString(), who: t("sheet.you") }, ...(h[id] ?? [])] }));
  const open = (c: Customer) => {
    setCurrent(c.id);
    setDraft(draftOf(c));
    setTab("identity");
    setView("directory");
  };
  /** Quitter la fiche avec un changement non validé : confirmation d'abord (comme les autres fiches) */
  const guard = (go: () => void) => (pending ? setLeaving(() => go) : go());
  const closeSheet = () =>
    guard(() => {
      setCurrent(null);
      setDraft(null);
    });
  const goTab = (v: View, seg?: Segment | "all") =>
    guard(() => {
      setCurrent(null);
      setDraft(null);
      if (seg !== undefined) setSegment(seg);
      setView(v);
    });
  const save = (d: CustomerDraft) => {
    if (!customer) return;
    const next = applyDraft(customer, d);
    setCustomers((xs) => xs.map((c) => (c.id === customer.id ? next : c)));
    setDraft(draftOf(next));
    log(customer.id, { what: "updated" });
    toast.success(t("sheet.saved", { name: next.name }));
  };
  const archive = (reason: string) => {
    if (!customer) return;
    setCustomers((xs) => xs.map((c) => (c.id === customer.id ? { ...c, active: false, archiveReason: reason } : c)));
    log(customer.id, { what: "archived", reason });
    toast.success(t("sheet.archivedToast", { name: customer.name }));
  };
  const restore = () => {
    if (!customer) return;
    setCustomers((xs) => xs.map((c) => (c.id === customer.id ? { ...c, active: true, archiveReason: undefined } : c)));
    log(customer.id, { what: "restored" });
    toast.success(t("sheet.restoredToast", { name: customer.name }));
  };
  const create = (v: NewCustomer) => {
    const id = Math.max(0, ...customers.map((c) => c.id)) + 1;
    const c: Customer = { ...blankCustomer(id, nextCustomerCode(customers)), firstName: v.firstName.trim(), lastName: v.lastName.trim(), name: fullName(v.firstName, v.lastName), phone: v.phone.trim(), site: v.site };
    setCustomers((xs) => [...xs, c]);
    setHistory((h) => ({ ...h, [id]: [{ date: new Date().toISOString(), who: t("sheet.you"), what: "created" }] }));
    setCreating(false);
    toast.success(t("new.created", { name: c.name, code: c.code }));
    open(c);
  };
  const addTask = (v: NewTask) => {
    setTasks((xs) => [...xs, { id: Math.max(0, ...xs.map((x) => x.id)) + 1, title: v.title.trim(), custom: true, target: v.target, owner: v.owner, dueInDays: v.dueInDays, priority: v.priority, status: "todo" }]);
    setNewTask(false);
    toast.success(t("followups.taskCreated"));
  };
  const toggleTask = (id: number) => setTasks((xs) => xs.map((x) => (x.id === id ? { ...x, status: x.status === "done" ? "todo" : "done" } : x)));

  // Flèche de retour de la fenêtre : fenêtres ouvertes d'abord, puis la fiche
  useBackStep(() => {
    if (leaving) setLeaving(null);
    else if (archiving) setArchiving(false);
    else if (creating) setCreating(false);
    else if (newTask) setNewTask(false);
    else return false;
    return true;
  }, 3);
  useBackStep(() => {
    if (!customer) return false;
    closeSheet();
    return true;
  }, 0);

  return (
    <div className="sc-page flex flex-col gap-4" data-testid="customers-screen">
      {connected && (
        <p role="note" data-testid="customers-demo-banner" className="flex items-start gap-2 rounded-xl border border-amber/40 bg-amber-l px-3 py-2 text-sm text-amber">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          {t("connectedDemo")}
        </p>
      )}
      <Tabs value={view} onValueChange={(v) => goTab(v as View)}>
        <div className="overflow-x-auto">
          <TabsList variant="line" className="w-max">
            {VIEWS.map((v) => (
              <TabsTrigger key={v} value={v} className={TOP_TAB} onClick={v === "directory" ? () => view === "directory" && customer && closeSheet() : undefined}>
                {t(`nav.${v}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </Tabs>

      {view === "overview" && (
        <CustomersOverview
          customers={customers}
          sites={DEMO_SITES}
          today={today}
          month={month}
          period={period}
          onPeriod={setPeriod}
          periodIso={iso}
          onOpen={open}
          onDirectory={(s) => goTab("directory", s ?? "all")}
        />
      )}
      {view === "directory" && !customer && (
        <CustomersDirectory customers={customers} days={periodDays(iso.from, iso.to)} period={iso} today={today} segment={segment} onSegment={setSegment} onOpen={open} onNew={() => setCreating(true)} canCreate={canCreate} />
      )}
      {view === "directory" && customer && draft && (
        <>
          <CustomerSheet
            customer={customer}
            sites={DEMO_SITES}
            history={[...(history[customer.id] ?? []), ...(customer.id <= 48 ? DEMO_HISTORY : [])]}
            canEdit={canEdit}
            onBack={closeSheet}
            onSave={save}
            onArchive={() => setArchiving(true)}
            onRestore={restore}
            onFollowUp={() => goTab("followups")}
            draft={draft}
            onDraft={setDraft}
            tab={tab}
            onTab={setTab}
          />
          <CustomerPerformance customer={customer} all={customers} sites={DEMO_SITES} today={today} period={perfPeriod} onPeriod={setPerfPeriod} periodIso={perfIso} />
        </>
      )}
      {view === "segmentation" && <CustomersSegmentation customers={customers} canCustomize={can("partners.settings.manage")} onDirectory={(s) => goTab("directory", s)} />}
      {view === "followups" && (
        <CustomersFollowUps
          customers={customers}
          tasks={tasks}
          target={target}
          today={today}
          month={month}
          canEdit={canEdit}
          onTarget={setTarget}
          onToggle={toggleTask}
          onNewTask={() => setNewTask(true)}
          onOpen={open}
        />
      )}

      <ConfirmDialog
        open={archiving}
        onOpenChange={setArchiving}
        title={t("sheet.archiveTitle", { name: customer?.name ?? "" })}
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
      <NewCustomerDialog open={creating} onOpenChange={setCreating} onCreate={create} nextCode={nextCustomerCode(customers)} />
      <NewTaskDialog open={newTask} onOpenChange={setNewTask} onCreate={addTask} />
    </div>
  );
}

const newSchema = z
  .object({
    firstName: z.string().trim().max(60),
    lastName: z.string().trim().max(60),
    phone: z.union([z.literal(""), z.string().trim().min(6).max(40)]),
    site: z.string(),
  })
  .refine((v) => fullName(v.firstName, v.lastName).length >= 2, { path: ["lastName"] });
type NewCustomer = z.infer<typeof newSchema>;
const NONE = "__none";

/** Nouveau client : l'essentiel (prénom, nom, téléphone, boutique) ; le reste se complète dans la fiche */
function NewCustomerDialog({ open, onOpenChange, onCreate, nextCode }: { open: boolean; onOpenChange: (o: boolean) => void; onCreate: (v: NewCustomer) => void; nextCode: string }) {
  const t = useTranslations("ui.customers");
  const form = useForm<NewCustomer>({ resolver: zodResolver(newSchema), defaultValues: { firstName: "", lastName: "", phone: "", site: "" } });
  const site = form.watch("site");
  const errors = form.formState.errors;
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
      <DialogContent className="sm:max-w-lg" data-testid="customer-new-dialog">
        <div>
          <DialogTitle className="text-lg font-semibold">{t("new.title")}</DialogTitle>
          <DialogDescription>{t("new.subtitle", { code: nextCode })}</DialogDescription>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{t("sheet.firstName")}</span>
              <Input {...form.register("firstName")} autoFocus data-testid="new-first-name" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{t("sheet.lastName")}</span>
              <Input {...form.register("lastName")} aria-invalid={Boolean(errors.lastName) || undefined} data-testid="new-last-name" />
            </label>
          </div>
          {errors.lastName && <span className="-mt-2 text-xs text-red-strong">{t("sheet.invalid.lastName")}</span>}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{t("sheet.phone")}</span>
              <Input type="tel" {...form.register("phone")} aria-invalid={Boolean(errors.phone) || undefined} />
              {errors.phone && <span className="text-xs text-red-strong">{t("sheet.invalid.phone")}</span>}
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{t("sheet.site")}</span>
              <Select value={site || NONE} onValueChange={(v) => form.setValue("site", v === NONE ? "" : v)}>
                <SelectTrigger className="w-full" aria-label={t("sheet.site")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t("sheet.none")}</SelectItem>
                  {DEMO_SITES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          </div>
          <p className="text-xs text-muted-foreground">{t("new.hint")}</p>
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

const taskSchema = z.object({
  title: z.string().trim().min(3).max(120),
  target: z.enum(TARGETS),
  owner: z.string().min(1),
  dueInDays: z.number().int().min(0).max(365),
  priority: z.enum(["high", "medium", "low"]),
});
type NewTask = z.infer<typeof taskSchema>;
const DUE = [1, 3, 7, 14, 30];

/** Nouvelle tâche : intitulé, cible, responsable, échéance, priorité (démonstration ; enregistrée au lot 5) */
function NewTaskDialog({ open, onOpenChange, onCreate }: { open: boolean; onOpenChange: (o: boolean) => void; onCreate: (v: NewTask) => void }) {
  const t = useTranslations("ui.customers.followups");
  const form = useForm<NewTask>({ resolver: zodResolver(taskSchema), defaultValues: { title: "", target: "atRisk", owner: DEMO_STAFF[0], dueInDays: 7, priority: "medium" } });
  const v = form.watch();
  const submit = form.handleSubmit((x) => {
    onCreate(x);
    form.reset();
  });
  const pick = <K extends "target" | "owner" | "dueInDays" | "priority">(k: K, label: string, options: { value: string; label: string }[], cast: (s: string) => NewTask[K]) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <Select value={String(v[k])} onValueChange={(s) => form.setValue(k, cast(s) as never)}>
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) form.reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-lg" data-testid="task-new-dialog">
        <div>
          <DialogTitle className="text-lg font-semibold">{t("newTaskTitle")}</DialogTitle>
          <DialogDescription>{t("newTaskSubtitle")}</DialogDescription>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{t("col.task")}</span>
            <Input {...form.register("title")} aria-invalid={Boolean(form.formState.errors.title) || undefined} autoFocus data-testid="task-title" />
            {form.formState.errors.title && <span className="text-xs text-red-strong">{t("taskInvalid")}</span>}
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            {pick("target", t("col.target"), TARGETS.map((x) => ({ value: x, label: t(`target.${x}.title`) })), (s) => s as Target)}
            {pick("owner", t("col.owner"), DEMO_STAFF.map((x) => ({ value: x, label: x })), (s) => s)}
            {pick("dueInDays", t("col.due"), DUE.map((d) => ({ value: String(d), label: t("inDays", { n: d }) })), Number)}
            {pick("priority", t("col.priority"), (["high", "medium", "low"] as Priority[]).map((p) => ({ value: p, label: t(`priority.${p}`) })), (s) => s as Priority)}
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" data-testid="task-submit">
              {t("create")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
