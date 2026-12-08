"use client";

import { ConfirmDialog, hasUnsaved, useBackStep, useScreenKey } from "@smart-collab/ui";
import { ArrowLeftIcon, ChevronRightIcon, PaletteIcon, ScrollTextIcon, ShieldCheckIcon, UsersIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useCan } from "@/lib/permissions";
import { AuditScreen } from "./admin/AuditScreen";
import { PeopleScreen } from "./admin/PeopleScreen";
import { RolesScreen } from "./admin/RolesScreen";
import { PersonalizationScreen } from "./PersonalizationScreen";
import { onSettingsRequest, pendingSettingsPage, rememberSettingsPage, rubriqueFromUrl } from "./settings/SettingsNav";
import { resumeSettingsPage } from "./settings/resume";

/** Rubriques ouvertes depuis Paramètres, dans la même fenêtre (décision du 05/12/2026) */
export type SettingsPage = "personalization" | "people" | "roles" | "audit";
const PAGES: Record<SettingsPage, () => ReactNode> = {
  personalization: () => <PersonalizationScreen />,
  people: () => <PeopleScreen />,
  roles: () => <RolesScreen />,
  audit: () => <AuditScreen />,
};

/**
 * Écran « Paramètres » : un menu de portes d'entrée (décision du 05/12/2026). Une tuile ouvre sa rubrique dans la même
 * fenêtre, avec le fil d'Ariane « Paramètres › Rubrique » pour revenir ; rien ne s'ouvre dans une autre fenêtre.
 * Une adresse directe (?ecran=audit), la recherche ou une action rapide demandent une rubrique par `requestSettingsPage`.
 */
export function SettingsScreen() {
  const t = useTranslations("settings");
  const ta = useTranslations("admin");
  const tu = useTranslations("ui.unsaved");
  const can = useCan();
  const screenKey = useScreenKey() ?? "";
  // Retour sur Personnalisation après un changement Liste ↔ Mosaïque fait depuis cette page (07/12/2026)
  const [page, setPage] = useState<SettingsPage | null>(() => (resumeSettingsPage() === "personalization" ? "personalization" : null));
  // Changement de rubrique en attente de confirmation (modifications non enregistrées) : vers le menu (null) ou une rubrique
  const [leaving, setLeaving] = useState<{ to: SettingsPage | null } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const confirming = useRef(false);
  const groups = [
    // Personnalisation : chacun règle son apparence (rubriques de l'entreprise réservées à l'administrateur, dans l'écran)
    { id: "set-perso", title: t("personalization.title"), links: [{ key: "personalization" as const, icon: <PaletteIcon />, title: t("personalization.title"), hint: t("personalization.tile"), needs: "core.settings.view" }] },
    {
      id: "set-admin",
      title: ta("settingsAdmin"),
      links: [
        { key: "people" as const, icon: <UsersIcon />, title: ta("peopleTitle"), hint: ta("settingsPeople"), needs: "core.users.view" },
        { key: "roles" as const, icon: <ShieldCheckIcon />, title: ta("rolesTitle"), hint: ta("settingsRoles"), needs: "core.roles.view" },
      ],
    },
    // Sécurité (décision du 03/12/2026) : le Journal d'audit, réservé à l'administrateur par défaut
    { id: "set-security", title: ta("settingsSecurity"), links: [{ key: "audit" as const, icon: <ScrollTextIcon />, title: ta("auditTitle"), hint: ta("settingsAudit"), needs: "core.audit.view" }] },
  ]
    .map((g) => ({ ...g, links: g.links.filter((l) => can(l.needs)) }))
    .filter((g) => g.links.length > 0);
  const links = groups.flatMap((g) => g.links);
  const current = links.find((l) => l.key === page);

  const go = (wanted: SettingsPage | null) => {
    // Une rubrique non permise n'est ni affichée, ni gardée en mémoire, ni dans l'adresse
    const next = wanted && links.some((l) => l.key === wanted) ? wanted : null;
    rememberSettingsPage(next); // retrouvée si la fenêtre est recréée (Liste ↔ Mosaïque, téléphone)
    setPage(next);
    top.current?.scrollIntoView({ block: "start" });
  };
  // Changer de rubrique ou revenir au menu : confirmation s'il reste des modifications non enregistrées (décision E3)
  const goSafely = (to: SettingsPage | null) => (to !== page && hasUnsaved(screenKey) ? setLeaving({ to }) : go(to));
  const back = () => goSafely(null);
  // Flèche de retour de la fenêtre : d'une rubrique vers le menu de Paramètres, avant de réduire (demande du 08/12/2026)
  useBackStep(() => {
    if (!page) return false;
    back();
    return true;
  }, 0);
  // Rubrique demandée de l'extérieur (adresse directe, recherche, action rapide)
  // (demande faite avant l'ouverture de la fenêtre, puis chaque nouvelle demande)
  const goSafelyRef = useRef(goSafely);
  useEffect(() => {
    goSafelyRef.current = goSafely;
  });
  useEffect(() => {
    const take = () => {
      const wanted = pendingSettingsPage() ?? rubriqueFromUrl();
      if (wanted) goSafelyRef.current(wanted);
    };
    take();
    return onSettingsRequest(take);
  }, []);

  if (current) {
    return (
      <div ref={top} className="flex flex-col gap-4" data-testid="settings-page" data-page={current.key}>
        <nav aria-label={t("title")} className="sc-page flex items-center gap-1 text-sm">
          <button
            type="button"
            onClick={back}
            data-testid="settings-back"
            className="rounded font-medium text-gold-strong outline-none underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {/* Flèche de retour sur téléphone seulement (décision A1 du 06/12/2026) */}
            <ArrowLeftIcon className="mr-1 inline size-4 align-[-3px] md:hidden" aria-hidden data-testid="settings-back-arrow" />
            {t("title")}
          </button>
          <ChevronRightIcon className="size-3.5 text-muted-foreground" aria-hidden />
          <span className="truncate text-muted-foreground" aria-current="page">
            {current.title}
          </span>
        </nav>
        {/* Bloc ordinaire (pas un élément de la colonne flexible) : l'écran garde toute la largeur, sans déborder */}
        <div className="min-w-0">
          {PAGES[current.key]()}
        </div>
        <ConfirmDialog
          open={leaving !== null}
          onOpenChange={(open) => {
            if (open) return;
            // « Retour » (pas la confirmation, qui ferme aussi la boîte) : on reste sur la rubrique ;
            // une demande extérieure refusée ne revient pas plus tard
            if (!confirming.current) rememberSettingsPage(page);
            confirming.current = false;
            setLeaving(null);
          }}
          title={tu("title")}
          description={tu("switch")}
          confirmLabel={tu("switchConfirm")}
          danger
          onConfirm={() => {
            confirming.current = true;
            const to = leaving?.to ?? null;
            setLeaving(null);
            go(to);
          }}
        />
      </div>
    );
  }

  return (
    <div ref={top} className="sc-page flex flex-col gap-6" data-testid="settings-menu">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </header>

      {groups.map((g) => (
        <section key={g.id} aria-labelledby={g.id} className="flex flex-col gap-3">
          <h2 id={g.id} className="font-semibold">
            {g.title}
          </h2>
          <div className="grid gap-3 @xl:grid-cols-2">
            {g.links.map((l) => (
              <button
                key={l.key}
                type="button"
                data-open={l.key}
                onClick={() => go(l.key)}
                className="flex items-center gap-3 rounded-xl border bg-card p-4 text-left shadow-card outline-none transition hover:border-primary focus-visible:ring-2 focus-visible:ring-ring [&>svg:first-child]:size-5 [&>svg:first-child]:text-gold-strong"
              >
                {l.icon}
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{l.title}</span>
                  <span className="block text-sm text-muted-foreground">{l.hint}</span>
                </span>
                <ChevronRightIcon className="size-4 text-muted-foreground" />
              </button>
            ))}
          </div>
        </section>
      ))}
      <p className="text-sm text-muted-foreground">{t("otherSettings")}</p>
    </div>
  );
}
