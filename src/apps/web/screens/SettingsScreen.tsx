"use client";

import { useOpenScreen } from "@smart-collab/ui";
import { ChevronRightIcon, PaletteIcon, ScrollTextIcon, ShieldCheckIcon, UsersIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCan } from "@/lib/permissions";

/**
 * Écran « Paramètres » : une liste de portes d'entrée (décision du 05/12/2026). Les réglages d'apparence ont leur écran
 * à part, Personnalisation ; l'administration et la sécurité ouvrent leurs propres écrans (décision G5).
 */
export function SettingsScreen() {
  const t = useTranslations("settings");
  const ta = useTranslations("admin");
  const can = useCan();
  const openScreen = useOpenScreen();
  const groups = [
    // Personnalisation : chacun règle son apparence (rubriques de l'entreprise réservées à l'administrateur, dans l'écran)
    { id: "set-perso", title: t("personalization.title"), links: [{ key: "personalization", icon: <PaletteIcon />, title: t("personalization.title"), hint: t("personalization.tile"), needs: "core.settings.view" }] },
    {
      id: "set-admin",
      title: ta("settingsAdmin"),
      links: [
        { key: "people", icon: <UsersIcon />, title: ta("peopleTitle"), hint: ta("settingsPeople"), needs: "core.users.view" },
        { key: "roles", icon: <ShieldCheckIcon />, title: ta("rolesTitle"), hint: ta("settingsRoles"), needs: "core.roles.view" },
      ],
    },
    // Sécurité (décision du 03/12/2026) : le Journal d'audit, réservé à l'administrateur par défaut
    { id: "set-security", title: ta("settingsSecurity"), links: [{ key: "audit", icon: <ScrollTextIcon />, title: ta("auditTitle"), hint: ta("settingsAudit"), needs: "core.audit.view" }] },
  ]
    .map((g) => ({ ...g, links: g.links.filter((l) => can(l.needs)) }))
    .filter((g) => g.links.length > 0);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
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
                onClick={() => openScreen(l.key)}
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
