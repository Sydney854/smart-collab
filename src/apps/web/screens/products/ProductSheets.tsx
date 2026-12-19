"use client";

import { ProductIdentity, type QuickAction, QuickActions, SiteStockBars } from "@smart-collab/ui/components/products/catalog";
import { AbcPill, ProductThumb, RotationPill, money } from "@smart-collab/ui/components/products/parts";
import { SHEET_TABS, type ProductPatch, ProductTabs, type SheetTab, patchChanged, patchOf } from "@smart-collab/ui/components/products/sheet";
import { ConfirmDialog, StatusBadge, useBackStep, useToast } from "@smart-collab/ui";
import { Button } from "@smart-collab/ui/components/ui/button";
import { type Movement, type Product, demoMovements, stockStatus, totalStock } from "@smart-collab/ui/lib/products";
import { ArchiveIcon, ChevronLeftIcon, ChevronRightIcon, DiffIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

function Crumb({ name, onBack, from }: { name: string; onBack: () => void; from: string }) {
  const t = useTranslations("ui.products");
  return (
    <nav aria-label={t("breadcrumb")} className="flex items-center gap-1 text-sm text-muted-foreground">
      <button type="button" onClick={onBack} className="hover:text-foreground hover:underline" data-testid="sheet-crumb-back">
        {from}
      </button>
      <ChevronRightIcon className="size-3.5" />
      <span className="truncate text-foreground">{name}</span>
    </nav>
  );
}

export type { ProductPatch } from "@smart-collab/ui/components/products/sheet";

type SheetProps = {
  product: Product;
  sites: string[];
  today: string;
  onBack: () => void;
  /** Nom de l'écran précédent (fil d'Ariane) : « Retour » y ramène */
  backLabel: string;
  /** Fournisseurs connus, proposés dans l'onglet Fournisseur */
  suppliers: string[];
  /** Ouverte par « Modifier » (menu Action) : « Toutes les informations » déjà dépliée */
  editing: boolean;
  /** Absents quand le profil n'a pas le droit (bouton masqué, la base refuse de toute façon) */
  onNew?: () => void;
  /** Absent sans le droit de modifier : la fiche reste en lecture */
  onSave?: (patch: ProductPatch) => void;
  /** Vraies données : mouvements lus dans la base (sinon, mouvements fictifs de la démonstration) */
  loadMovements?: (p: Product) => Promise<Movement[]>;
  onArchive?: () => void;
};

/**
 * Brouillon des informations modifiées dans la fiche (décision du 13/12/2026) : on change une case,
 * puis « Ajuster » valide. Un autre produit repart des valeurs enregistrées.
 */
function useSheetDraft(p: Product, onSave: ((patch: ProductPatch) => void) | undefined, suppliers: string[]) {
  const t = useTranslations("ui.products");
  const toast = useToast();
  const [draft, setDraft] = useState<ProductPatch>(() => patchOf(p));
  const [forId, setForId] = useState(p.id);
  if (forId !== p.id) {
    setForId(p.id);
    setDraft(patchOf(p));
  }
  const pending = patchChanged(p, draft);
  /** Valide les changements ; renvoie false s'il n'y avait rien à valider */
  const adjust = () => {
    if (!pending || !onSave) return false;
    const name = draft.name.trim();
    const code = draft.code.trim();
    if (!name || name.length > 120 || !code || code.length > 40 || !draft.family.trim() || draft.purchase < 0 || (draft.purchase === 0 && p.purchase > 0) || draft.sale <= 0 || draft.promo >= draft.sale) {
      toast.error(t("adjustInvalid"));
      return true;
    }
    const saved = { ...draft, name, code, family: draft.family.trim(), subFamily: draft.subFamily.trim(), supplier: draft.supplier.trim() || p.supplier };
    onSave(saved);
    // Le brouillon reprend les valeurs nettoyées (espaces retirés) : plus rien n'est « en attente » après Ajuster
    setDraft(saved);
    return true;
  };
  // Quitter la fiche (Retour, Nouveau) avec un changement non validé : confirmation d'abord
  const [leaving, setLeaving] = useState<null | (() => void)>(null);
  const guard = (go: () => void) => () => (pending ? setLeaving(() => go) : go());
  // Flèche de retour : la question « Quitter sans valider ? » ouverte se ferme en premier
  useBackStep(() => {
    if (leaving === null) return false;
    setLeaving(null);
    return true;
  }, 3);
  const leaveDialog = (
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
        setDraft(patchOf(p));
        go?.();
      }}
    />
  );
  return { edit: onSave ? { draft, onDraft: setDraft, suppliers } : undefined, pending, adjust, guard, leaveDialog };
}

/**
 * Onglets de la fiche avec mémoire : la flèche de retour de la fenêtre revient d'abord à l'onglet précédent,
 * puis, s'il reste un changement non validé, demande confirmation avant de quitter la fiche (13/12/2026)
 */
function useSheetTabs(pending: boolean, leave: () => void) {
  const [tab, setTabRaw] = useState<SheetTab>("identity");
  const [history, setHistory] = useState<SheetTab[]>([]);
  // Onglet courant tenu à jour dès le clic : un même clic peut annoncer deux fois le même onglet
  const shown = useRef<SheetTab>("identity");
  const setTab = (next: SheetTab) => {
    const from = shown.current;
    shown.current = next;
    if (next !== from) setHistory((h) => [...h, from].slice(-20));
    setTabRaw(next);
  };
  useBackStep(() => {
    const prev = history.at(-1);
    if (prev) {
      setHistory((h) => h.slice(0, -1));
      shown.current = prev;
      setTabRaw(prev);
      return true;
    }
    if (pending) {
      leave();
      return true;
    }
    return false;
  }, 1);
  return [tab, setTab] as const;
}

function SheetHead({ onBack, onNew, onArchive, children, extra }: { onBack: () => void; onNew?: () => void; onArchive?: () => void; children?: ReactNode; extra?: ReactNode }) {
  const t = useTranslations("ui.products");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="mr-auto min-w-0">{children}</div>
      <Button variant="outline" onClick={onBack}>
        <ChevronLeftIcon />
        {t("back")}
      </Button>
      {onArchive && (
        <Button variant="outline" onClick={onArchive}>
          <ArchiveIcon />
          {t("archive")}
        </Button>
      )}
      {extra}
      {onNew && (
        <Button onClick={onNew} data-testid="sheet-new">
          <PlusIcon />
          {t("newShort")}
        </Button>
      )}
    </div>
  );
}

/** Fiche produit option 1 · page DreamsERP : photos à gauche, 7 onglets à droite */
/** Mouvements de l'onglet Historique : fictifs en démonstration, lus dans la base sur les vraies données */
function useMovements(p: Product, load?: (p: Product) => Promise<Movement[]>) {
  const demo = useMemo(() => (load ? [] : demoMovements(p)), [p, load]);
  const [real, setReal] = useState<Movement[]>([]);
  useEffect(() => {
    if (!load) return;
    let live = true;
    load(p).then((m) => live && setReal(m), () => live && setReal([]));
    return () => {
      live = false;
    };
  }, [p, load]);
  return load ? real : demo;
}

export function ProductSheetPage({ product: p, sites, today, onBack, backLabel, suppliers, onNew, onSave, onArchive, loadMovements }: SheetProps) {
  const t = useTranslations("ui.products");
  const movements = useMovements(p, loadMovements);
  const { edit, pending, adjust, guard, leaveDialog } = useSheetDraft(p, onSave, suppliers);
  const [tab, setTab] = useSheetTabs(pending, guard(onBack));
  // Option 1 sans boutons rapides : « Ajuster » dans l'en-tête, actif dès qu'une information a changé
  const adjustButton = onSave && (
    <Button variant="outline" disabled={!pending} onClick={adjust} data-testid="sheet-adjust" className={pending ? "border-selection text-selection" : ""}>
      <DiffIcon />
      {t("quick.adjust")}
    </Button>
  );
  return (
    <div className="flex flex-col gap-3" data-testid="product-sheet-page">
      <Crumb name={p.name} onBack={guard(onBack)} from={backLabel} />
      {leaveDialog}
      <SheetHead onBack={guard(onBack)} onNew={onNew && guard(onNew)} onArchive={onArchive} extra={adjustButton}>
        <h2 className="truncate text-xl font-semibold">{p.name}</h2>
        <p className="text-sm text-muted-foreground">
          {p.code} · {p.family} / {p.subFamily}
        </p>
      </SheetHead>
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
          <ProductTabs product={p} sites={sites} movements={movements} today={today} tab={tab} onTab={setTab} edit={edit} />
        </div>
      </div>
    </div>
  );
}

/** Fiche produit option 2 · fiche visuelle (par défaut) : grande photo, boutons rapides, stock par site, 7 rubriques */
export function ProductSheetVisual({ product: p, sites, today, onBack, backLabel, suppliers, onQuick, editing, onNew, onSave, onArchive, loadMovements }: SheetProps & { onQuick: (a: QuickAction) => void }) {
  const tabs = useTranslations("ui.products.tabs");
  const t = useTranslations("ui.products");
  const movements = useMovements(p, loadMovements);
  const [infoOpen, setInfoOpen] = useState(editing);
  const { edit, pending, adjust, guard, leaveDialog } = useSheetDraft(p, onSave, suppliers);
  const [tab, setTab] = useSheetTabs(pending, guard(onBack));
  return (
    <div className="flex flex-col gap-3" data-testid="product-sheet-visual">
      <Crumb name={p.name} onBack={guard(onBack)} from={backLabel} />
      {leaveDialog}
      <SheetHead onBack={guard(onBack)} onNew={onNew && guard(onNew)} onArchive={onArchive} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <div className="flex flex-col gap-3 self-start overflow-hidden rounded-xl border bg-card shadow-card">
          <ProductIdentity product={p} bleed />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {/* « Ajuster » valide d'abord les informations modifiées dans la fiche ; sans changement, il ajuste le stock */}
          <QuickActions pending={pending} onAction={(a) => (a === "adjust" && adjust()) || (a === "label" ? guard(() => onQuick(a))() : onQuick(a))} />
          <div className="rounded-xl border bg-card p-4 shadow-card">
            <h3 className="mb-3 text-sm font-semibold">{tabs("stock")}</h3>
            <SiteStockBars product={p} sites={sites} />
          </div>
          <details className="group rounded-xl border bg-card shadow-card" data-testid="all-sections" open={infoOpen} onToggle={(e) => setInfoOpen(e.currentTarget.open)}>
            <summary className="cursor-pointer list-none px-4 py-3 font-semibold">
              <ChevronRightIcon aria-hidden className="inline size-4 transition-transform group-open:rotate-90" /> {t("allInfo", { n: SHEET_TABS.length })}
            </summary>
            <div className="px-4 pb-4">
              <ProductTabs product={p} sites={sites} movements={movements} today={today} tab={tab} onTab={setTab} edit={edit} />
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
