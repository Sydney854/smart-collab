"use client";

import { ConfirmDialog, ModuleIcon, type ModuleIconKey, iconSizeVars, useAppearance, useOnline } from "@smart-collab/ui";
import { Button } from "@smart-collab/ui/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@smart-collab/ui/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@smart-collab/ui/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@smart-collab/ui/components/ui/sheet";
import { ArchiveIcon, BlocksIcon, CheckIcon, EyeIcon, LockIcon, MoreHorizontalIcon, SearchIcon, WifiOffIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { type PreviewItem, type StoreApp, type StoreData, installApp, loadStore, previewInstall, uninstallApp } from "@/lib/apps/actions";
import { useCan } from "@/lib/permissions";

/** Icône illustrée quand elle existe pour l'application (ICONES_MODULES.md), sinon une icône Lucide sobre */
const ICONS: Record<string, ModuleIconKey> = { core: "apps", inventory: "stock", purchase: "purchases", finance: "finance", pos: "pos", sales: "sales" };
/** Lot en cours : une application d'un lot ultérieur est installable en « Aperçu » (décision A du 30/11/2026) */
const CURRENT_LOT = 1;
const FAMILIES = ["core", "sales", "supply", "finance"] as const;

/**
 * App Store réel (lot 1, étape 4 ; fiche core.apps ; EF-APP-01 à 06) : applications par famille, filtre et recherche,
 * fiche détaillée au clic sur la carte, Installer (applications ajoutées listées avant confirmation),
 * Désinstaller (menu « ··· », refus si une application installée en dépend, motif, données conservées), Réinstaller.
 */
export function StoreLive({ initial }: { initial: StoreData }) {
  const t = useTranslations("store");
  const tf = useTranslations("families");
  const locale = useLocale() as "fr" | "en";
  const router = useRouter();
  const can = useCan();
  const online = useOnline();
  const { iconStyle, iconSize } = useAppearance();
  const [data, setData] = useState(initial);
  const [preview, setPreview] = useState<{ app: StoreApp; items: PreviewItem[] }>();
  const [removing, setRemoving] = useState<StoreApp>();
  const [blocked, setBlocked] = useState<{ app: StoreApp; by: StoreApp[] }>();
  const [detail, setDetail] = useState<StoreApp>();
  const [busy, setBusy] = useState(false);
  const [family, setFamily] = useState<string>("all");
  const [query, setQuery] = useState("");
  const manage = can("core.apps.manage");
  const name = (a: { name: { fr: string; en: string } }) => a.name[locale] ?? a.name.fr;
  const byId = (id: string) => data.apps.find((x) => x.id === id);
  const label = (id: string) => name(byId(id) ?? { name: { fr: id, en: id } });
  const desc = (id: string) => (t.has(`desc.${id}`) ? t(`desc.${id}`) : "");
  const needs = (a: StoreApp) => a.dependsOn.filter((d) => d !== "core");
  /** Applications qui ont besoin de celle-ci (et celles installées, qui bloquent sa désinstallation) */
  const usedBy = (a: StoreApp) => data.apps.filter((x) => x.dependsOn.includes(a.id));
  const upcoming = (a: StoreApp) => (a.lot ?? 1) > CURRENT_LOT;

  // Filtre par famille et recherche (fiche core.apps), sans accents ni majuscules
  const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const matches = (a: StoreApp) => !query.trim() || fold(`${a.name.fr} ${a.name.en} ${desc(a.id)}`).includes(fold(query.trim()));
  const visible = data.apps.filter((a) => (family === "all" || a.category === family) && matches(a));

  const refresh = async () => {
    const next = await loadStore();
    if (next) setData(next);
    // Le menu ne montre que les applications installées (EF-APP-04) : la page relit l'installation
    router.refresh();
  };
  const askInstall = async (a: StoreApp) => {
    setDetail(undefined);
    setPreview({ app: a, items: await previewInstall(a.id) });
  };
  const askUninstall = (a: StoreApp) => {
    setDetail(undefined);
    // Refus annoncé avant la confirmation, avec la liste des applications qui en dépendent (fiche core.apps)
    const by = usedBy(a).filter((x) => x.status === "installed");
    if (by.length > 0) setBlocked({ app: a, by });
    else setRemoving(a);
  };

  const icon = (a: StoreApp, cls: string) =>
    ICONS[a.id] ? (
      <ModuleIcon module={ICONS[a.id] as ModuleIconKey} iconStyle={iconStyle} className={cls} />
    ) : (
      <BlocksIcon className={`${cls} text-gold-strong`} aria-hidden />
    );

  const status = (a: StoreApp) =>
    a.isCore ? (
      <span className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
        <LockIcon className="size-3" aria-hidden /> {t("alwaysOn")}
      </span>
    ) : a.status === "installed" ? (
      <span className="inline-flex items-center gap-1 rounded-lg bg-green-l px-2.5 py-1 text-xs font-semibold text-green">
        <CheckIcon className="size-3.5" aria-hidden /> {t("installed")}
      </span>
    ) : a.status === "archived" ? (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <ArchiveIcon className="size-3" aria-hidden /> {t("archived")}
      </span>
    ) : !a.inPlan ? (
      <span className="text-xs font-semibold text-muted-foreground">{t("notInPlan")}</span>
    ) : (
      <span className="text-xs text-muted-foreground">{t("available")}</span>
    );

  /** Bouton principal : Installer / Réinstaller (le menu « ··· » porte Désinstaller) */
  const action = (a: StoreApp) =>
    manage && !a.isCore && a.status !== "installed" && a.inPlan ? (
      <Button
        size="sm"
        variant="outline"
        className="border-primary"
        disabled={busy || !online}
        title={online ? undefined : t("offline")}
        onClick={(e) => {
          e.stopPropagation();
          void askInstall(a);
        }}
      >
        {a.status === "archived" ? t("reinstall") : t("install")}
      </Button>
    ) : null;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6" data-testid="store-live">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
          <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={t("familyFilter")}
            value={family}
            onChange={(e) => setFamily(e.target.value)}
            data-testid="store-family"
            className="h-9 rounded-md border bg-card px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="all">{t("allFamilies")}</option>
            {FAMILIES.map((f) => (
              <option key={f} value={f}>
                {tf(f)}
              </option>
            ))}
          </select>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchApps")}
              aria-label={t("searchApps")}
              data-testid="store-search"
              className="h-9 w-48 rounded-md border bg-card pr-2 pl-8 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>
      </header>

      {!online && (
        <p className="flex items-center gap-2 rounded-xl border border-amber/40 bg-amber-l px-4 py-2.5 text-sm text-amber" role="status" data-testid="store-offline">
          <WifiOffIcon className="size-4" aria-hidden /> {t("offline")}
        </p>
      )}
      {visible.length === 0 && (
        <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground" data-testid="store-empty">
          {t("noResult")}
        </p>
      )}

      {FAMILIES.map((fam) => {
        const apps = visible.filter((a) => a.category === fam);
        if (apps.length === 0) return null;
        return (
          <section key={fam} className="flex flex-col gap-3">
            <h2 className="font-semibold">{tf(fam)}</h2>
            <ul className="sc-icon-sized grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4" style={iconSizeVars(iconSize)}>
              {apps.map((a) => (
                <li key={a.id} data-app={a.id} data-status={a.status} className="relative flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4 shadow-card transition hover:border-primary/60">
                  {/* Toute la carte ouvre la fiche détaillée (bouton étiré sur la carte) */}
                  <button
                    type="button"
                    className="absolute inset-0 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={t("openDetail", { name: name(a) })}
                    onClick={() => setDetail(a)}
                  />
                  <div className="flex items-start justify-between gap-2">
                    <span className="grid size-[var(--sc-icon-box)] place-items-center rounded-[22%] border bg-card shadow-card">{icon(a, "size-[var(--sc-icon-draw)]")}</span>
                    {manage && a.status === "installed" && !a.isCore && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="relative z-10 size-8" aria-label={t("moreActions", { name: name(a) })}>
                            <MoreHorizontalIcon />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem variant="destructive" disabled={!online} onSelect={() => askUninstall(a)}>
                            {t("uninstall")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold">{name(a)}</h3>
                    {desc(a.id) && <p className="text-sm text-muted-foreground">{desc(a.id)}</p>}
                    {needs(a).length > 0 && <p className="mt-1 text-xs text-muted-foreground">{t("needs", { list: needs(a).map(label).join(", ") })}</p>}
                  </div>
                  {upcoming(a) && !a.isCore && (
                    <span className="inline-flex w-fit items-center gap-1 rounded-lg bg-primary/15 px-2 py-0.5 text-xs font-semibold text-gold-strong" data-testid="preview-badge">
                      <EyeIcon className="size-3" aria-hidden /> {t("previewLot", { lot: a.lot ?? 0 })}
                    </span>
                  )}
                  <div className="relative z-10 mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                    {status(a)}
                    {action(a)}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {/* Fiche détaillée de l'application (panneau latéral, fiche core.apps ; décision B du 30/11/2026) */}
      <Sheet open={!!detail} onOpenChange={(o) => !o && setDetail(undefined)}>
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md" data-testid="app-detail">
          {detail && (
            <>
              <SheetHeader className="gap-3">
                <span className="grid size-14 place-items-center rounded-[22%] border bg-card shadow-card">{icon(detail, "size-10")}</span>
                <SheetTitle className="text-xl">{name(detail)}</SheetTitle>
                <SheetDescription>{desc(detail.id)}</SheetDescription>
                <div className="flex flex-wrap items-center gap-2">
                  {status(detail)}
                  {upcoming(detail) && !detail.isCore && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-primary/15 px-2 py-0.5 text-xs font-semibold text-gold-strong">
                      <EyeIcon className="size-3" aria-hidden /> {t("previewLot", { lot: detail.lot ?? 0 })}
                    </span>
                  )}
                </div>
              </SheetHeader>
              <dl className="flex flex-col gap-4 px-4 pb-4 text-sm">
                <div>
                  <dt className="text-xs font-semibold text-muted-foreground">{t("family")}</dt>
                  <dd>{tf(detail.category)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-muted-foreground">{t("dependsOn")}</dt>
                  <dd>{needs(detail).length ? needs(detail).map(label).join(", ") : t("nothing")}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-muted-foreground">{t("usedBy")}</dt>
                  <dd>
                    {usedBy(detail).length
                      ? usedBy(detail)
                          .map((x) => `${name(x)}${x.status === "installed" ? ` (${t("installed").toLowerCase()})` : ""}`)
                          .join(", ")
                      : t("nothing")}
                  </dd>
                </div>
                {!detail.inPlan && !detail.isCore && <p className="rounded-lg bg-muted p-3 text-muted-foreground">{t("notInPlanHint")}</p>}
              </dl>
              <div className="mt-auto flex flex-wrap gap-2 border-t p-4">
                {action(detail)}
                {manage && detail.status === "installed" && !detail.isCore && (
                  <Button variant="ghost" className="text-destructive" disabled={!online} onClick={() => askUninstall(detail)}>
                    {t("uninstall")}
                  </Button>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Installer / Réinstaller : applications ajoutées listées avant confirmation (EF-APP-02) */}
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(undefined)}>
        <DialogContent>
          {preview && (
            <>
              <DialogHeader>
                <DialogTitle>{preview.app.status === "archived" ? t("reinstallTitle", { name: name(preview.app) }) : t("installTitle", { name: name(preview.app) })}</DialogTitle>
                <DialogDescription>
                  {preview.app.status === "archived"
                    ? t("reinstallKeepsData")
                    : (() => {
                        const extra = preview.items.filter((i) => !i.installed && i.id !== preview.app.id);
                        return extra.length > 0 ? t("installWillAddAlso", { name: name(preview.app), list: extra.map(name).join(", ") }) : t("installAlone", { name: name(preview.app) });
                      })()}
                </DialogDescription>
              </DialogHeader>
              <ul className="flex flex-col gap-1 text-sm" data-testid="install-preview">
                {preview.items
                  .filter((i) => !i.installed)
                  .map((i) => (
                    <li key={i.id} className="flex items-center gap-2">
                      <CheckIcon className="size-4 text-green" aria-hidden /> {name(i)}
                    </li>
                  ))}
              </ul>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setPreview(undefined)}>
                  {t("cancel")}
                </Button>
                <Button
                  disabled={busy || !online}
                  onClick={async () => {
                    const app = preview.app;
                    setBusy(true);
                    const result = await installApp(app.id);
                    setBusy(false);
                    setPreview(undefined);
                    if (result.ok) toast.success(t("installedLiveToast", { name: name(app) }));
                    else toast.error(t(`errors.${result.error ?? "failed"}`));
                    await refresh();
                  }}
                >
                  {preview.app.status === "archived" ? t("reinstall") : t("confirmInstall")}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Désinstallation refusée : les applications installées qui en dépendent, avant toute confirmation (EF-APP-03) */}
      <Dialog open={!!blocked} onOpenChange={(o) => !o && setBlocked(undefined)}>
        <DialogContent data-testid="uninstall-blocked">
          {blocked && (
            <>
              <DialogHeader>
                <DialogTitle>{t("cannotUninstallTitle", { name: name(blocked.app) })}</DialogTitle>
                <DialogDescription>{t("cannotUninstall", { list: blocked.by.map(name).join(", ") })}</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button onClick={() => setBlocked(undefined)}>{t("understood")}</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Désinstaller : motif obligatoire, données conservées (EF-APP-03) */}
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(undefined)}
        title={removing ? t("uninstallTitle", { name: name(removing) }) : ""}
        description={t("uninstallKeepsData")}
        danger
        requireReason
        confirmLabel={t("uninstall")}
        onConfirm={async (reason) => {
          const a = removing;
          setRemoving(undefined);
          if (!a) return;
          const result = await uninstallApp(a.id, reason ?? "");
          if (result.ok) toast.success(t("uninstalledToast", { name: name(a) }));
          else if (result.error === "dependents") toast.error(t("errors.dependents", { list: (result.detail ?? "").split(", ").map(label).join(", ") }));
          else toast.error(t(`errors.${result.error ?? "failed"}`));
          await refresh();
        }}
      />
    </div>
  );
}
