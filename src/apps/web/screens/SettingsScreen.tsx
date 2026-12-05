"use client";

import {
  BAR_POSITIONS,
  type BarPosition,
  DateRangePicker,
  PERIOD_SHORTCUTS,
  type PeriodShortcut,
  type RangeValue,
  WEEK_STARTS,
  type WeekStart,
  parsePeriodShortcuts,
  presetRange,
  ICON_SIZES,
  ICON_PALETTES,
  ICON_STYLES,
  type IconPalette,
  type IconSize,
  type IconStyle,
  ModuleIcon,
  type ModuleIconKey,
  WIZARD_LAYOUTS,
  type WizardLayout,
  iconSizeVars,
  useAppearance,
} from "@smart-collab/ui";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@smart-collab/ui/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@smart-collab/ui/components/ui/toggle-group";
import { useOpenScreen } from "@smart-collab/ui";
import { CheckIcon, ChevronRightIcon, ScrollTextIcon, ShieldCheckIcon, UsersIcon } from "lucide-react";
import { useCan } from "@/lib/permissions";
import { useTranslations } from "next-intl";
import { Checkbox } from "@smart-collab/ui/components/ui/checkbox";
import { type ReactNode, useState } from "react";
import { WindowSettings } from "./WindowSettings";
import { EmailSettings } from "./EmailSettings";

const PREVIEW: ModuleIconKey[] = ["dashboard", "sales", "pos", "stock", "purchases", "finance"];
/** Aperçu des palettes : des icônes qui couvrent la plupart des couleurs */
const PALETTE_PREVIEW: ModuleIconKey[] = ["dashboard", "sales", "control", "finance", "reports", "sites"];

/** Carte de choix (bouton radio) : aperçu + nom, bordure or quand choisie. */
function Choice({ checked, onSelect, label, hint, children }: { checked: boolean; onSelect: () => void; label: string; hint?: string; children?: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className="relative flex min-w-0 flex-col items-center gap-2 rounded-xl border-2 bg-card p-3 text-center text-sm font-medium outline-none transition hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring aria-checked:border-primary aria-checked:bg-primary/5"
    >
      {checked && (
        <span className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
          <CheckIcon className="size-3" aria-hidden />
        </span>
      )}
      {children}
      <span className="leading-tight">{label}</span>
      {hint && <span className="text-xs font-normal text-muted-foreground">{hint}</span>}
    </button>
  );
}

/**
 * Écran « Paramètres » — partie Apparence (05_UI_UX/ICONES_MODULES.md § 5).
 * Les autres parties des Paramètres (société, utilisateurs, droits…) arrivent au lot 1.
 */
export function SettingsScreen() {
  const t = useTranslations("settings");
  const { iconStyle, iconPalette, iconSize, wizardLayout, barPosition, periodShortcuts, periodDefault, weekStart, set } = useAppearance();
  const tr = useTranslations("ui.range");
  const shortcuts = parsePeriodShortcuts(periodShortcuts);
  // Aperçu de la barre de période, avec les réglages en cours
  const [preview, setPreview] = useState<RangeValue>(() => ({ preset: periodDefault, ...presetRange(periodDefault) }));
  const toggleShortcut = (p: PeriodShortcut, on: boolean) => {
    const next = PERIOD_SHORTCUTS.filter((x) => (x === p ? on : shortcuts.includes(x)));
    if (next.length === 0) return; // au moins un raccourci reste affiché
    set("periodShortcuts", next.join(","));
    if (!next.includes(periodDefault)) set("periodDefault", next[0] as PeriodShortcut);
  };
  const ta = useTranslations("admin");
  const can = useCan();
  const openScreen = useOpenScreen();
  const adminLinks = [
    { key: "people", icon: <UsersIcon />, title: ta("peopleTitle"), hint: ta("settingsPeople"), needs: "core.users.view" },
    { key: "roles", icon: <ShieldCheckIcon />, title: ta("rolesTitle"), hint: ta("settingsRoles"), needs: "core.roles.view" },
  ].filter((l) => can(l.needs));
  // Sécurité (décision du 03/12/2026) : le Journal d'audit, réservé à l'administrateur par défaut
  const securityLinks = [{ key: "audit", icon: <ScrollTextIcon />, title: ta("auditTitle"), hint: ta("settingsAudit"), needs: "core.audit.view" }].filter((l) => can(l.needs));

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </header>

      {[
        { id: "set-admin", title: ta("settingsAdmin"), links: adminLinks },
        { id: "set-security", title: ta("settingsSecurity"), links: securityLinks },
      ]
        .filter((g) => g.links.length > 0)
        .map((g) => (
          <section key={g.id} aria-labelledby={g.id} className="flex flex-col gap-3">
            <h2 id={g.id} className="font-semibold">{g.title}</h2>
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

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle>{t("appearance")}</CardTitle>
          <CardDescription>{t("appearanceHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-8">
          <section aria-labelledby="set-style" data-testid="setting-style">
            <h2 id="set-style" className="font-semibold">{t("iconStyle")}</h2>
            <p className="mb-3 text-sm text-muted-foreground">{t("iconStyleHint")}</p>
            <div role="radiogroup" aria-labelledby="set-style" className="grid grid-cols-2 gap-3 @xl:grid-cols-3 @4xl:grid-cols-5">
              {ICON_STYLES.map((s: IconStyle) => (
                <Choice key={s} checked={iconStyle === s} onSelect={() => set("iconStyle", s)} label={t(`styles.${s}`)}>
                  <span className="flex gap-1.5 rounded-lg bg-card p-1">
                    {(["dashboard", "sales", "stock"] as ModuleIconKey[]).map((k) => (
                      <ModuleIcon key={k} module={k} iconStyle={s} className="size-9" />
                    ))}
                  </span>
                </Choice>
              ))}
            </div>
          </section>

          <section aria-labelledby="set-palette" data-testid="setting-palette">
            <h2 id="set-palette" className="font-semibold">{t("iconPalette")}</h2>
            <p className="mb-3 text-sm text-muted-foreground">{t("iconPaletteHint")}</p>
            <div role="radiogroup" aria-labelledby="set-palette" className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
              {(Object.keys(ICON_PALETTES) as IconPalette[]).map((p) => (
                <Choice key={p} checked={iconPalette === p} onSelect={() => set("iconPalette", p)} label={t(`palettes.${p}.name`)} hint={t(`palettes.${p}.hint`)}>
                  <span className="flex flex-wrap justify-center gap-1.5 rounded-lg bg-card p-1">
                    {PALETTE_PREVIEW.map((k) => (
                      // En Trait, les icônes suivent la couleur de l'interface : l'aperçu montre la palette en Multicolore
                      <ModuleIcon key={k} module={k} iconStyle={iconStyle === "trait" ? "multi" : iconStyle} palette={p} className="size-8" />
                    ))}
                  </span>
                </Choice>
              ))}
            </div>
          </section>

          <section aria-labelledby="set-size" data-testid="setting-size">
            <h2 id="set-size" className="font-semibold">{t("iconSize")}</h2>
            <p className="mb-3 text-sm text-muted-foreground">{t("iconSizeHint")}</p>
            <ToggleGroup
              type="single"
              variant="outline"
              aria-labelledby="set-size"
              value={iconSize}
              onValueChange={(v) => v && set("iconSize", v as IconSize)}
              className="flex-wrap"
            >
              {(Object.keys(ICON_SIZES) as IconSize[]).map((s) => (
                <ToggleGroupItem key={s} value={s}>
                  {t(`sizes.${s}`)} · {ICON_SIZES[s][0]} px
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {/* Aperçu de la mosaïque à la taille choisie */}
            <div className="sc-icon-sized mt-4 flex flex-wrap gap-4 rounded-xl border bg-muted p-4" style={iconSizeVars(iconSize)} aria-label={t("preview")}>
              {PREVIEW.map((k) => (
                <span key={k} className="grid size-[calc(var(--sc-icon-box)+40px)] place-items-center rounded-[24%] border bg-card shadow-card">
                  <ModuleIcon module={k} iconStyle={iconStyle} className="size-[var(--sc-icon-box)]" />
                </span>
              ))}
            </div>
          </section>

          <section aria-labelledby="set-bar" data-testid="setting-bar">
            <h2 id="set-bar" className="font-semibold">{t("barPosition")}</h2>
            <p className="mb-3 text-sm text-muted-foreground">{t("barPositionHint")}</p>
            <div role="radiogroup" aria-labelledby="set-bar" className="grid grid-cols-2 gap-3 @xl:max-w-md">
              {BAR_POSITIONS.map((p: BarPosition) => (
                <Choice key={p} checked={barPosition === p} onSelect={() => set("barPosition", p)} label={t(`barPositions.${p}`)} />
              ))}
            </div>
          </section>

          <WindowSettings Choice={Choice} />

          <section aria-labelledby="set-period" data-testid="setting-period" className="flex flex-col gap-4">
            <div>
              <h2 id="set-period" className="font-semibold">{t("period")}</h2>
              <p className="text-sm text-muted-foreground">{t("periodHint")}</p>
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">{t("periodShortcuts")}</legend>
              <div className="grid gap-x-4 gap-y-2 @md:grid-cols-2 @2xl:grid-cols-3">
                {PERIOD_SHORTCUTS.map((p) => (
                  <label key={p} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={shortcuts.includes(p)}
                      disabled={shortcuts.length === 1 && shortcuts.includes(p)}
                      onCheckedChange={(c) => toggleShortcut(p, c === true)}
                    />
                    {tr(p)}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex flex-col gap-1 text-sm font-medium @xl:max-w-xs">
              {t("periodDefault")}
              <select
                value={periodDefault}
                onChange={(e) => set("periodDefault", e.target.value as PeriodShortcut)}
                data-testid="setting-period-default"
                className="h-9 rounded-md border bg-card px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {shortcuts.map((p) => (
                  <option key={p} value={p}>
                    {tr(p)}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <p id="set-week" className="mb-2 text-sm font-medium">{t("weekStart")}</p>
              <div role="radiogroup" aria-labelledby="set-week" className="grid grid-cols-2 gap-3 @xl:max-w-md">
                {WEEK_STARTS.map((w: WeekStart) => (
                  <Choice key={w} checked={weekStart === w} onSelect={() => set("weekStart", w)} label={t(`weekStarts.${w}`)} />
                ))}
              </div>
            </div>
            <div className="rounded-xl border bg-muted p-4" aria-label={t("preview")}>
              <p className="mb-2 text-xs font-semibold text-muted-foreground uppercase">{t("preview")}</p>
              <DateRangePicker value={preview} onChange={setPreview} />
            </div>
          </section>

          <section aria-labelledby="set-wizard" data-testid="setting-wizard">
            <h2 id="set-wizard" className="font-semibold">{t("wizard")}</h2>
            <p className="mb-3 text-sm text-muted-foreground">{t("wizardHint")}</p>
            <div role="radiogroup" aria-labelledby="set-wizard" className="grid gap-3 @xl:grid-cols-2">
              {WIZARD_LAYOUTS.map((w: WizardLayout) => (
                <Choice key={w} checked={wizardLayout === w} onSelect={() => set("wizardLayout", w)} label={t(`wizards.${w}`)} hint={t(`wizardsHint.${w}`)} />
              ))}
            </div>
          </section>
          {/* Valeur de l'entreprise : réservée à l'administrateur (masquée sinon) */}
          {can("core.settings.manage") && <EmailSettings />}
        </CardContent>
      </Card>
      <p className="text-sm text-muted-foreground">{t("otherSettings")}</p>
    </div>
  );
}
