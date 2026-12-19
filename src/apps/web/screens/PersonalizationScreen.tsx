"use client";

import {
  BAR_POSITIONS,
  type BarPosition,
  DateRangePicker,
  ICON_PALETTES,
  ICON_SIZES,
  ICON_STYLES,
  type IconPalette,
  type IconSize,
  type IconStyle,
  iconSizeVars,
  ModuleIcon,
  type ModuleIconKey,
  PERIOD_SHORTCUTS,
  type PeriodShortcut,
  parsePeriodShortcuts,
  presetRange,
  type RangeValue,
  PAGE_WIDTHS,
  type PageWidth,
  useAppearance,
  WEEK_STARTS,
  WIZARD_LAYOUTS,
  type WeekStart,
  type WizardLayout,
} from "@smart-collab/ui";
import { Checkbox } from "@smart-collab/ui/components/ui/checkbox";
import { ConfirmDialog, hasUnsaved, useBackStep, useLayoutMode, useScreenKey, useScTheme } from "@smart-collab/ui";
import { SELECTION_COLORS, type SelectionColor } from "@smart-collab/ui/tokens";
import { LAYOUT_MODES } from "@smart-collab/ui/workspace";
import { BellRingIcon, BoxesIcon, CalendarDaysIcon, CheckIcon, MousePointerClickIcon, PaletteIcon, TypeIcon, LayoutGridIcon, ListChecksIcon, ListIcon, LogInIcon, MailIcon, PanelBottomIcon, SquareStackIcon, TagsIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useRef, useState } from "react";
import { useCan } from "@/lib/permissions";
import { EmailSettings } from "./EmailSettings";
import { LoginPageSettings } from "./LoginPageSettings";
import { ProductDisplaySettings } from "./products/ProductDisplaySettings";
import { Choice } from "./settings/Choice";
import { type Section, visibleSections } from "./settings/sections";
import { Setting } from "./settings/Setting";
import { BarIllustration, PageWidthIllustration, SizeIllustration, WeekIllustration, WizardIllustration } from "./settings/illustrations";
import { EventColorSettings } from "./events/EventColorSettings";
import { SegmentColorSettings } from "@smart-collab/ui/components/customers/segmentation";
import { EventIconSettings } from "./events/EventIconSettings";
import { TextSettings } from "./TextSettings";
import { WindowSettings } from "./WindowSettings";
import { rememberSettingsPlace, takeSettingsSection } from "./settings/resume";

/** Dessin d'une couleur de sélection : une carte choisie (bordure et coche) et un interrupteur allumé */
function SelectionSwatch({ color, on }: { color: string; on: string }) {
  return (
    <span aria-hidden className="flex h-14 w-full items-center justify-center gap-2 rounded-lg bg-muted p-2">
      <span className="relative h-9 w-12 rounded-md border-2 bg-card" style={{ borderColor: color }}>
        <span className="absolute -top-1.5 -right-1.5 grid size-4 place-items-center rounded-full" style={{ background: color, color: on }}>
          <CheckIcon className="size-2.5" />
        </span>
      </span>
      <span className="flex h-5 w-9 items-center justify-end rounded-full p-0.5" style={{ background: color }}>
        <span className="size-4 rounded-full bg-card" />
      </span>
    </span>
  );
}

const PREVIEW: ModuleIconKey[] = ["dashboard", "sales", "pos", "stock", "purchases", "finance"];
/** Aperçu des palettes : des icônes qui couvrent la plupart des couleurs */
const PALETTE_PREVIEW: ModuleIconKey[] = ["dashboard", "sales", "control", "finance", "reports", "sites"];

/** Rubriques, dans l'ordre validé le 05/12/2026 */

const SECTION_ICONS: Record<Section, ReactNode> = {
  icons: <LayoutGridIcon />,
  text: <TypeIcon />,
  selection: <MousePointerClickIcon />,
  eventColors: <PaletteIcon />,
  eventIcons: <BellRingIcon />,
  bars: <PanelBottomIcon />,
  windows: <SquareStackIcon />,
  period: <CalendarDaysIcon />,
  wizard: <ListChecksIcon />,
  email: <MailIcon />,
  loginPage: <LogInIcon />,
  catalog: <BoxesIcon />,
  segments: <TagsIcon />,
};

/**
 * Paramètres → Personnalisation (décision du 05/12/2026) : tous les réglages d'apparence dans un écran à part, ouvert par
 * une tuile de Paramètres ; menu des rubriques à gauche (pastilles qui défilent sur téléphone), un dessin par choix.
 * Fiche : 05_UI_UX/maquettes/core.settings-appearance.md ; maquette : 05_UI_UX/references/etape7-personnalisation-2026-12-05.html.
 */
export function PersonalizationScreen() {
  const t = useTranslations("settings");
  const tp = useTranslations("settings.personalization");
  const tr = useTranslations("ui.range");
  const can = useCan();
  // Pastilles de la couleur principale : la teinte réellement appliquée dans le thème en cours
  const dark = useScTheme().mode === "dark";
  const { iconStyle, iconPalette, iconSize, wizardLayout, barPosition, pageWidth, periodShortcuts, periodDefault, weekStart, selection, set } = useAppearance();
  // Les couleurs des e-mails sont un réglage de l'entreprise : rubrique masquée sans le droit
  // Les réglages de l'entreprise (assistant, e-mails) : rubriques masquées sans le droit (décision du 05/12/2026, P1)
  const sections = visibleSections(can);
  // Changer de rubrique avec des modifications non enregistrées : confirmation (décision du 05/12/2026, E3)
  const screenKey = useScreenKey() ?? "";
  const [pendingSection, setPendingSection] = useState<Section | null>(null);
  const tu = useTranslations("ui.unsaved");
  const go = (s: Section) => (s !== section && hasUnsaved(screenKey) ? setPendingSection(s) : setSection(s));
  const [chosen, setChosen] = useState<Section>(() => {
    const back = takeSettingsSection();
    return back && (sections as readonly string[]).includes(back) ? (back as Section) : "icons";
  });
  // Rubrique devenue interdite (droit retiré) : retour à la première
  const section = sections.includes(chosen) ? chosen : sections[0];
  // Rubriques visitées : la flèche de retour de la fenêtre revient à la précédente (demande du 08/12/2026)
  const visited = useRef<Section[]>([]);
  const returning = useRef(false);
  const setSection = (s: Section) => {
    if (s === section) return;
    if (!returning.current) visited.current.push(section);
    returning.current = false;
    setChosen(s);
  };
  useBackStep(() => {
    let prev = visited.current.pop();
    while (prev && (prev === section || !sections.includes(prev))) prev = visited.current.pop();
    if (!prev) return false;
    returning.current = true;
    go(prev);
    return true;
  }, 1);
  const shortcuts = parsePeriodShortcuts(periodShortcuts);
  // Aperçu de la barre de période : repart du raccourci par défaut chaque fois qu'il change
  const [manual, setManual] = useState<{ from: PeriodShortcut; value: RangeValue } | null>(null);
  const preview: RangeValue = manual && manual.from === periodDefault ? manual.value : { preset: periodDefault, ...presetRange(periodDefault) };
  // Menu principal Liste / Mosaïque (choix de chaque personne, Mosaïque par défaut)
  const layout = useLayoutMode();
  const toggleShortcut = (p: PeriodShortcut, on: boolean) => {
    const next = PERIOD_SHORTCUTS.filter((x) => (x === p ? on : shortcuts.includes(x)));
    if (next.length === 0) return; // au moins un raccourci reste affiché
    set("periodShortcuts", next.join(","));
    if (!next.includes(periodDefault)) set("periodDefault", next[0] as PeriodShortcut);
  };
  const letters = tp("weekLetters").split(",");

  const body: Record<Section, ReactNode> = {
    icons: (
      <>
        <Setting id="set-style" testId="setting-style" title={t("iconStyle")} hint={t("iconStyleHint")}>
          {/* Autant de cartes par ligne que la place le permet, en fenêtre comme en plein écran : l'aperçu ne déborde jamais */}
          <div role="radiogroup" aria-labelledby="set-style" className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3">
            {ICON_STYLES.map((s: IconStyle) => (
              <Choice key={s} checked={iconStyle === s} onSelect={() => set("iconStyle", s)} label={t(`styles.${s}`)} setting="iconStyle" value={s}>
                <span className="mr-4 flex max-w-[calc(100%-1rem)] gap-1.5 rounded-lg bg-muted p-1.5">
                  {(["dashboard", "sales", "stock"] as ModuleIconKey[]).map((k) => (
                    <ModuleIcon key={k} module={k} iconStyle={s} className="size-9 min-w-0 shrink" />
                  ))}
                </span>
              </Choice>
            ))}
          </div>
        </Setting>
        <Setting id="set-palette" testId="setting-palette" title={t("iconPalette")} hint={t("iconPaletteHint")}>
          <div role="radiogroup" aria-labelledby="set-palette" className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
            {(Object.keys(ICON_PALETTES) as IconPalette[]).map((p) => (
              <Choice key={p} checked={iconPalette === p} onSelect={() => set("iconPalette", p)} label={t(`palettes.${p}.name`)} hint={t(`palettes.${p}.hint`)} setting="iconPalette" value={p}>
                <span className="flex flex-wrap justify-center gap-1.5 rounded-lg bg-muted p-1.5">
                  {PALETTE_PREVIEW.map((k) => (
                    // En Trait, les icônes suivent la couleur de l'interface : l'aperçu montre la palette en Multicolore
                    <ModuleIcon key={k} module={k} iconStyle={iconStyle === "trait" ? "multi" : iconStyle} palette={p} className="size-8" />
                  ))}
                </span>
              </Choice>
            ))}
          </div>
        </Setting>
        <Setting id="set-size" testId="setting-size" title={t("iconSize")} hint={t("iconSizeHint")}>
          <div role="radiogroup" aria-labelledby="set-size" className="grid grid-cols-2 gap-3 @2xl:grid-cols-4">
            {(Object.keys(ICON_SIZES) as IconSize[]).map((z) => (
              <Choice key={z} checked={iconSize === z} onSelect={() => set("iconSize", z)} label={`${t(`sizes.${z}`)} · ${ICON_SIZES[z][0]} px`} setting="iconSize" value={z}>
                <SizeIllustration size={z} />
              </Choice>
            ))}
          </div>
          {/* Aperçu de la mosaïque à la taille choisie */}
          <div className="sc-icon-sized flex flex-wrap gap-4 rounded-xl border bg-muted p-4" style={iconSizeVars(iconSize)} aria-label={t("preview")}>
            {PREVIEW.map((k) => (
              <span key={k} className="grid size-[calc(var(--sc-icon-box)+40px)] place-items-center rounded-[24%] border bg-card shadow-card">
                <ModuleIcon module={k} iconStyle={iconStyle} className="size-[var(--sc-icon-box)]" />
              </span>
            ))}
          </div>
        </Setting>
      </>
    ),
    bars: (
      <>
        {layout && (
          <Setting id="set-layout" testId="setting-layout" title={t("layoutMode")} hint={t("layoutModeHint")}>
            <div role="radiogroup" aria-labelledby="set-layout" className="grid grid-cols-2 gap-3 @2xl:max-w-xl">
              {LAYOUT_MODES.map((m) => (
                <Choice key={m} checked={layout.mode === m} onSelect={() => {
                  if (m !== layout.mode) rememberSettingsPlace("personalization", section);
                  layout.set(m, screenKey || undefined);
                }} label={t(`layoutModes.${m}`)} setting="layoutMode" value={m} data={{ "data-value": m }}>
                  <span aria-hidden className="grid h-10 place-items-center text-muted-foreground [&>svg]:size-7">
                    {m === "mosaic" ? <LayoutGridIcon /> : <ListIcon />}
                  </span>
                </Choice>
              ))}
            </div>
          </Setting>
        )}
      <Setting id="set-bar" testId="setting-bar" title={t("barPosition")} hint={t("barPositionHint")}>
        <div role="radiogroup" aria-labelledby="set-bar" className="grid grid-cols-2 gap-3 @2xl:max-w-xl">
          {BAR_POSITIONS.map((p: BarPosition) => (
            <Choice key={p} checked={barPosition === p} onSelect={() => set("barPosition", p)} label={t(`barPositions.${p}`)} setting="barPosition" value={p}>
              <BarIllustration position={p} />
            </Choice>
          ))}
        </div>
      </Setting>
      {/* Largeur des écrans en plein écran (demande du 13/12/2026) : proportionnelle (variante D du 08/12) par défaut */}
      <Setting id="set-page-width" testId="setting-page-width" title={t("pageWidth")} hint={t("pageWidthHint")}>
        <div role="radiogroup" aria-labelledby="set-page-width" className="grid grid-cols-2 gap-3 @2xl:grid-cols-4">
          {PAGE_WIDTHS.map((w: PageWidth) => (
            <Choice key={w} checked={pageWidth === w} onSelect={() => set("pageWidth", w)} label={t(`pageWidths.${w}`)} hint={w === "proportional" ? t("pageWidthDefault") : undefined} setting="pageWidth" value={w} data={{ "data-value": w }}>
              <PageWidthIllustration width={w} />
            </Choice>
          ))}
        </div>
      </Setting>
      </>
    ),
    text: <TextSettings />,
    // Couleur de sélection (décision du 08/12/2026) : vert par défaut, clic droit pour le choix par défaut de l'entreprise
    selection: (
      <Setting id="set-selection" testId="setting-selection" title={t("selection")} hint={t("selectionHint")}>
        <div role="radiogroup" aria-labelledby="set-selection" className="grid grid-cols-2 gap-3 @xl:grid-cols-3 @4xl:grid-cols-6">
          {(Object.keys(SELECTION_COLORS) as SelectionColor[]).map((c) => (
            <Choice key={c} checked={selection === c} onSelect={() => set("selection", c)} label={t(`selectionColors.${c}`)} setting="selection" value={c} data={{ "data-value": c }}>
              <SelectionSwatch color={dark ? SELECTION_COLORS[c].dark : SELECTION_COLORS[c].color} on={dark ? SELECTION_COLORS[c].onDark : SELECTION_COLORS[c].on} />
            </Choice>
          ))}
        </div>
      </Setting>
    ),
    eventColors: <EventColorSettings />,
    // Couleurs des segments clients (décision du 19/12/2026), aussi visibles dans Clients → Segmentation
    segments: <SegmentColorSettings canCustomize={can("partners.settings.manage")} />,
    eventIcons: <EventIconSettings />,
    windows: <WindowSettings />,
    period: (
      <>
        <Setting id="set-period" testId="setting-period" title={t("period")} hint={t("periodHint")}>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">{t("periodShortcuts")}</legend>
            <div className="grid gap-x-4 gap-y-2 @md:grid-cols-2 @2xl:grid-cols-3">
              {PERIOD_SHORTCUTS.map((p) => (
                <label key={p} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={shortcuts.includes(p)} disabled={shortcuts.length === 1 && shortcuts.includes(p)} onCheckedChange={(c) => toggleShortcut(p, c === true)} />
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
          {/* L'aperçu réel de la barre de période sert de dessin : il suit les réglages en cours */}
          <div className="rounded-xl border bg-muted p-4" aria-label={t("preview")}>
            <p className="mb-2 text-xs font-semibold text-muted-foreground uppercase">{t("preview")}</p>
            <DateRangePicker value={preview} onChange={(value) => setManual({ from: periodDefault, value })} />
          </div>
        </Setting>
        <Setting id="set-week" testId="setting-week" title={t("weekStart")} hint={tp("weekHint")}>
          <div role="radiogroup" aria-labelledby="set-week" className="grid grid-cols-2 gap-3 @2xl:max-w-xl">
            {WEEK_STARTS.map((w: WeekStart) => (
              <Choice key={w} checked={weekStart === w} onSelect={() => set("weekStart", w)} label={t(`weekStarts.${w}`)} setting="weekStart" value={w}>
                <WeekIllustration start={w} letters={letters} />
              </Choice>
            ))}
          </div>
        </Setting>
      </>
    ),
    wizard: (
      <Setting id="set-wizard" testId="setting-wizard" title={t("wizard")} hint={t("wizardHint")} scope="company">
        <div role="radiogroup" aria-labelledby="set-wizard" className="grid gap-3 @xl:grid-cols-2 @2xl:max-w-3xl">
          {WIZARD_LAYOUTS.map((w: WizardLayout) => (
            <Choice key={w} checked={wizardLayout === w} onSelect={() => set("wizardLayout", w)} label={t(`wizards.${w}`)} hint={t(`wizardsHint.${w}`)}>
              <WizardIllustration layout={w} />
            </Choice>
          ))}
        </div>
        <p className="text-xs text-muted-foreground" data-testid="setting-wizard-device">{tp("deviceOnly")}</p>
      </Setting>
    ),
    email: (
      <Setting id="set-email-colors" testId="setting-email-colors" title={tp("emailColors")} hint={t("emailHint")} scope="company">
        <EmailSettings />
      </Setting>
    ),
    loginPage: (
      <Setting id="set-login-page" testId="setting-login" title={tp("loginPanel")} hint={tp("loginPanelHint")} scope="company">
        <LoginPageSettings />
      </Setting>
    ),
    catalog: (
      <Setting id="set-catalog" testId="setting-catalog" title={tp("catalogTitle")} hint={tp("catalogHint")} scope="company">
        <ProductDisplaySettings />
      </Setting>
    ),
  };

  return (
    <div className="sc-page flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{tp("title")}</h1>
        <p className="mt-1 text-muted-foreground">{tp("subtitle")}</p>
      </header>
      <div className="grid overflow-hidden rounded-2xl border bg-card shadow-card @3xl:grid-cols-[13rem_minmax(0,1fr)]">
        <nav
          aria-label={tp("sections")}
          data-testid="personalization-nav"
          className="flex gap-1.5 overflow-x-auto border-b bg-muted/50 p-2.5 @3xl:flex-col @3xl:overflow-visible @3xl:border-r @3xl:border-b-0"
        >
          <div className="hidden px-3 pb-1 @3xl:block">
            {/* Fil d'Ariane « Paramètres › Personnalisation » : affiché par Paramètres (même fenêtre, décision du 05/12/2026) */}
            <p className="text-xs text-muted-foreground">{tp("sections")}</p>
          </div>
          {sections.map((s) => (
            <button
              key={s}
              type="button"
              data-section={s}
              aria-current={section === s ? "page" : undefined}
              onClick={() => go(s)}
              className="flex shrink-0 items-center gap-2.5 rounded-lg border border-transparent px-3 py-2 text-sm font-medium whitespace-nowrap text-left outline-none transition hover:bg-primary/10 @3xl:whitespace-normal focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:border-selection aria-[current=page]:bg-selection/10 aria-[current=page]:font-semibold @3xl:aria-[current=page]:border-transparent @3xl:aria-[current=page]:shadow-[inset_3px_0_0_var(--color-selection)] [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-gold-strong"
            >
              {SECTION_ICONS[s]}
              {tp(`names.${s}`)}
            </button>
          ))}
        </nav>
        <div className="flex min-w-0 flex-col gap-7 p-4 @xl:p-6" data-testid="personalization-content" data-section={section}>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">{tp(`names.${section}`)}</h2>
            <p className="text-sm text-muted-foreground">{tp(`hints.${section}`)}</p>
          </div>
          {body[section]}
        </div>
        <ConfirmDialog
          open={pendingSection !== null}
          onOpenChange={(v) => {
            if (v) return;
            returning.current = false;
            setPendingSection(null);
          }}
          title={tu("title")}
          description={tu("switch")}
          confirmLabel={tu("switchConfirm")}
          danger
          onConfirm={() => {
            if (pendingSection) setSection(pendingSection);
            setPendingSection(null);
          }}
        />
      </div>
      {/* Texte a sa propre phrase (« Chaque choix s'applique tout de suite… ») : pas de doublon */}
      {!["email", "text", "eventColors", "eventIcons", "loginPage", "catalog", "segments"].includes(section) && <p className="text-sm text-muted-foreground">{t("appearanceHint")}</p>}
    </div>
  );
}
