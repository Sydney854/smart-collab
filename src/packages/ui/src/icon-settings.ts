/**
 * Réglages d'apparence (Paramètres → Apparence, 05_UI_UX/ICONES_MODULES.md § 5) — règles pures,
 * utilisables côté serveur (lecture des cookies) comme dans le navigateur.
 * Style des icônes de modules, taille des icônes, présentation de l'assistant de choix des modules.
 * Retenus d'abord dans le navigateur (listes fermées : toute autre valeur est ignorée),
 * puis dans le profil quand la connexion existera (lot 1).
 */

import type { CSSProperties } from "react";
import { DEFAULT_SELECTION, ICON_PALETTES, type IconPalette, type SelectionColor, isSelectionColor } from "./tokens";
import { DEFAULT_LAYOUT_MODE, isLayoutMode } from "./components/workspace/state";
import { EVENT_ICON_STYLES } from "./events";
import { DEFAULT_TEXT_SETTINGS, type TextSettings, isContrastLevel, isFontKey, isTextSize, isTextWeight } from "./text-settings";

/** Palettes de marque des icônes : Ivoire par défaut (décision du 10/12/2026 ; Smart Collab avant) */
export const DEFAULT_ICON_PALETTE: IconPalette = "ivoire";
export function isIconPalette(value: unknown): value is IconPalette {
  return typeof value === "string" && Object.hasOwn(ICON_PALETTES, value);
}

// Pastille retirée le 01/12/2026, rétablie le 06/12/2026 sous le nom « Pastille douce » et choisie par défaut (décision T4)
export const ICON_STYLES = ["trait", "bi", "multi", "grad", "duo", "pill"] as const;
export type IconStyle = (typeof ICON_STYLES)[number];
/** Style par défaut : B · Multicolore (décision du 10/12/2026 ; Pastille douce avant), modifiable par l'entreprise. */
export const DEFAULT_ICON_STYLE: IconStyle = "multi";

export function isIconStyle(value: unknown): value is IconStyle {
  return typeof value === "string" && (ICON_STYLES as readonly string[]).includes(value);
}

/** Taille du cadre et du dessin, en pixels. */
export const ICON_SIZES = { s: [44, 30], m: [56, 40], l: [72, 52], xl: [88, 64] } as const;
export type IconSize = keyof typeof ICON_SIZES;
export const DEFAULT_ICON_SIZE: IconSize = "l";
/** Sous cette largeur d'écran, la taille est ramenée à Moyenne (deux tuiles par ligne). */
export const PHONE_ICON_BREAKPOINT = 560;

export const WIZARD_LAYOUTS = ["1", "2"] as const;
export type WizardLayout = (typeof WIZARD_LAYOUTS)[number];
export const DEFAULT_WIZARD_LAYOUT: WizardLayout = "1";

/** Position de la barre des écrans ouverts (modes Liste et Mosaïque), décision du 28/11/2026 */
export const BAR_POSITIONS = ["bottom", "top"] as const;
export type BarPosition = (typeof BAR_POSITIONS)[number];
export const DEFAULT_BAR_POSITION: BarPosition = "bottom";
/**
 * Largeur des écrans en plein écran (demande du 13/12/2026) : « proportionnelle » = variante D validée le 08/12/2026
 * (bord à bord jusqu'à 1 200 px, puis un quart de l'excédent en marge, 160 px au plus), par défaut.
 */
export const PAGE_WIDTHS = ["proportional", "full", "comfort", "compact"] as const;
export type PageWidth = (typeof PAGE_WIDTHS)[number];
export const DEFAULT_PAGE_WIDTH: PageWidth = "proportional";
export function isPageWidth(value: unknown): value is PageWidth {
  return typeof value === "string" && (PAGE_WIDTHS as readonly string[]).includes(value);
}
export function isBarPosition(value: unknown): value is BarPosition {
  return typeof value === "string" && (BAR_POSITIONS as readonly string[]).includes(value);
}

/**
 * Barre de période (calendrier global), personnalisable dans Paramètres → Apparence (demande du 30/11/2026) :
 * raccourcis affichés, raccourci par défaut, premier jour de la semaine.
 */
export const PERIOD_SHORTCUTS = ["today", "yesterday", "last7", "last30", "thisMonth", "lastMonth", "thisQuarter", "lastQuarter", "q1", "q2", "q3", "q4", "thisYear", "lastYear"] as const;
export type PeriodShortcut = (typeof PERIOD_SHORTCUTS)[number];
export const DEFAULT_PERIOD_DEFAULT: PeriodShortcut = "thisMonth";
/** Liste enregistrée sous forme « today,last7,… » ; toute valeur inconnue est ignorée */
// Liste proposée au départ (décision du 30/11/2026) ; les autres raccourcis se réactivent dans Paramètres → Apparence
export const DEFAULT_PERIOD_LIST: readonly PeriodShortcut[] = ["today", "yesterday", "last7", "thisMonth", "lastMonth", "q1", "q2", "q3", "q4", "thisYear", "lastYear"];
export const DEFAULT_PERIOD_SHORTCUTS = DEFAULT_PERIOD_LIST.join(",");
export function isPeriodShortcut(value: unknown): value is PeriodShortcut {
  return typeof value === "string" && (PERIOD_SHORTCUTS as readonly string[]).includes(value);
}
export function parsePeriodShortcuts(value: string | undefined): PeriodShortcut[] {
  const list = (value ?? "").split(",").filter(isPeriodShortcut);
  return PERIOD_SHORTCUTS.filter((p) => (list.length > 0 ? list : DEFAULT_PERIOD_LIST).includes(p));
}
export const WEEK_STARTS = ["monday", "sunday"] as const;
export type WeekStart = (typeof WEEK_STARTS)[number];
export const DEFAULT_WEEK_START: WeekStart = "monday";
export function isWeekStart(value: unknown): value is WeekStart {
  return typeof value === "string" && (WEEK_STARTS as readonly string[]).includes(value);
}

export function isIconSize(value: unknown): value is IconSize {
  return typeof value === "string" && Object.hasOwn(ICON_SIZES, value);
}
export function isWizardLayout(value: unknown): value is WizardLayout {
  return typeof value === "string" && (WIZARD_LAYOUTS as readonly string[]).includes(value);
}

/**
 * Fenêtres (Paramètres → Apparence, décisions du 02/12/2026) : disposition intelligente toujours automatique,
 * aperçus d'Alt + N à la même taille que la vue Alt + Entrée ; seul le voile (et l'image) se règle.
 */
/**
 * Image d'arrière-plan relue sur l'appareil : seule une image JPEG ou PNG encodée dans la valeur est acceptée
 * (jamais une adresse Internet, pour qu'aucun site extérieur ne soit appelé), sinon rien.
 */
export function safeBgImage(v: string | null | undefined): string | null {
  return v && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : null;
}

export const OVERVIEW_VEILS = ["clear", "light", "strong"] as const;
export type OverviewVeil = (typeof OVERVIEW_VEILS)[number];
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);

export type Appearance = TextSettings & {
  iconStyle: IconStyle;
  overviewVeil: OverviewVeil;
  iconPalette: IconPalette;
  iconSize: IconSize;
  wizardLayout: WizardLayout;
  barPosition: BarPosition;
  /** Largeur des écrans en plein écran (13/12/2026) */
  pageWidth: PageWidth;
  /** Couleur de sélection (vert par défaut, décision du 08/12/2026) */
  selection: SelectionColor;
  /** Raccourcis de la barre de période, séparés par des virgules (voir parsePeriodShortcuts) */
  periodShortcuts: string;
  periodDefault: PeriodShortcut;
  weekStart: WeekStart;
};

/**
 * Choix par défaut de l'entreprise (décision du 07/12/2026) : un clic droit sur une carte de choix de la Personnalisation
 * permet à l'administrateur d'en faire le choix par défaut de toute l'entreprise. Il s'applique à chaque personne
 * tant qu'elle n'a rien choisi ; un réglage absent suit la valeur d'origine de l'application.
 */
export const COMPANY_DEFAULT_KEYS = ["iconStyle", "iconPalette", "iconSize", "layoutMode", "barPosition", "overviewVeil", "weekStart", "textSize", "textWeight", "font", "contrast", "selection", "eventIconStyle", "pageWidth"] as const;
export type CompanyDefaultKey = (typeof COMPANY_DEFAULT_KEYS)[number];
export type CompanyDefaults = Partial<Record<CompanyDefaultKey, string>>;
const COMPANY_DEFAULT_RULES: Record<CompanyDefaultKey, [origin: string, valid: (v: unknown) => boolean]> = {
  iconStyle: [DEFAULT_ICON_STYLE, isIconStyle],
  iconPalette: [DEFAULT_ICON_PALETTE, isIconPalette],
  iconSize: [DEFAULT_ICON_SIZE, isIconSize],
  layoutMode: [DEFAULT_LAYOUT_MODE, isLayoutMode],
  barPosition: [DEFAULT_BAR_POSITION, isBarPosition],
  overviewVeil: ["clear", (v) => oneOf(OVERVIEW_VEILS, v)],
  weekStart: [DEFAULT_WEEK_START, isWeekStart],
  textSize: [DEFAULT_TEXT_SETTINGS.textSize, isTextSize],
  textWeight: [DEFAULT_TEXT_SETTINGS.textWeight, isTextWeight],
  font: [DEFAULT_TEXT_SETTINGS.font, isFontKey],
  contrast: [DEFAULT_TEXT_SETTINGS.contrast, isContrastLevel],
  selection: [DEFAULT_SELECTION, isSelectionColor],
  // Style des icônes d'événements (clic droit, demande du 08/12/2026) : repris par « Revenir aux réglages par défaut »
  eventIconStyle: ["douce", (v) => oneOf(EVENT_ICON_STYLES, v)],
  // Largeur des écrans (clic droit, décision du 13/12/2026)
  pageWidth: [DEFAULT_PAGE_WIDTH, isPageWidth],
};
export function isCompanyDefaultKey(value: unknown): value is CompanyDefaultKey {
  return typeof value === "string" && (COMPANY_DEFAULT_KEYS as readonly string[]).includes(value);
}
/** La valeur fait-elle partie des choix proposés pour ce réglage ? */
export function isCompanyDefaultValue(key: CompanyDefaultKey, value: unknown): value is string {
  return COMPANY_DEFAULT_RULES[key][1](value);
}
/** Valeur d'origine de l'application (celle de Smart Collab), pour « Rétablir le défaut d'origine » */
export function originDefault(key: CompanyDefaultKey): string {
  return COMPANY_DEFAULT_RULES[key][0];
}
/** Garde seulement les réglages connus avec une valeur proposée ; tout le reste est ignoré */
export function normalizeCompanyDefaults(raw: unknown): CompanyDefaults {
  const out: CompanyDefaults = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const key of COMPANY_DEFAULT_KEYS) {
    const v = (raw as Record<string, unknown>)[key];
    if (Object.hasOwn(raw, key) && isCompanyDefaultValue(key, v)) out[key] = v;
  }
  return out;
}
/** Choix par défaut en vigueur : celui de l'entreprise, sinon la valeur d'origine */
export function companyDefault(defaults: CompanyDefaults, key: CompanyDefaultKey): string {
  return defaults[key] ?? originDefault(key);
}

/** Lit les réglages (cookies ou autre source), sinon les choix par défaut de l'entreprise, sinon les valeurs d'origine. */
export function readAppearance(get: (name: string) => string | undefined, defaults: CompanyDefaults = {}): Appearance {
  const d = normalizeCompanyDefaults(defaults);
  const def = <T extends string>(key: CompanyDefaultKey) => companyDefault(d, key) as T;
  const style = get(APPEARANCE_COOKIES.iconStyle);
  const palette = get(APPEARANCE_COOKIES.iconPalette);
  const veil = get(APPEARANCE_COOKIES.overviewVeil);
  const iconSz = get(APPEARANCE_COOKIES.iconSize);
  const wizard = get(APPEARANCE_COOKIES.wizardLayout);
  const bar = get(APPEARANCE_COOKIES.barPosition);
  const width = get(APPEARANCE_COOKIES.pageWidth);
  const shortcuts = parsePeriodShortcuts(get(APPEARANCE_COOKIES.periodShortcuts));
  const periodDef = get(APPEARANCE_COOKIES.periodDefault);
  const week = get(APPEARANCE_COOKIES.weekStart);
  const size = get(APPEARANCE_COOKIES.textSize);
  const weight = get(APPEARANCE_COOKIES.textWeight);
  const font = get(APPEARANCE_COOKIES.font);
  const contrast = get(APPEARANCE_COOKIES.contrast);
  const auto = get(APPEARANCE_COOKIES.contrastAuto);
  const selection = get(APPEARANCE_COOKIES.selection);
  return {
    selection: isSelectionColor(selection) ? selection : def("selection"),
    textSize: isTextSize(size) ? size : def("textSize"),
    textWeight: isTextWeight(weight) ? weight : def("textWeight"),
    font: isFontKey(font) ? font : def("font"),
    contrast: isContrastLevel(contrast) ? contrast : def("contrast"),
    contrastAuto: auto === "off" ? "off" : "on",
    periodShortcuts: shortcuts.join(","),
    // Le raccourci par défaut doit faire partie des raccourcis affichés
    periodDefault: isPeriodShortcut(periodDef) && shortcuts.includes(periodDef) ? periodDef : shortcuts.includes(DEFAULT_PERIOD_DEFAULT) ? DEFAULT_PERIOD_DEFAULT : (shortcuts[0] as PeriodShortcut),
    weekStart: isWeekStart(week) ? week : def("weekStart"),
    barPosition: isBarPosition(bar) ? bar : def("barPosition"),
    pageWidth: isPageWidth(width) ? width : def("pageWidth"),
    iconStyle: isIconStyle(style) ? style : def("iconStyle"),
    iconPalette: isIconPalette(palette) ? palette : def("iconPalette"),
    overviewVeil: oneOf(OVERVIEW_VEILS, veil) ? veil : def("overviewVeil"),
    iconSize: isIconSize(iconSz) ? iconSz : def("iconSize"),
    wizardLayout: isWizardLayout(wizard) ? wizard : DEFAULT_WIZARD_LAYOUT,
  };
}

export const APPEARANCE_COOKIES = {
  iconStyle: "sc-icon-style",
  iconPalette: "sc-icon-palette",
  overviewVeil: "sc-overview-veil",
  iconSize: "sc-icon-size",
  wizardLayout: "sc-wizard",
  barPosition: "sc-bar-position",
  pageWidth: "sc-page-width",
  periodShortcuts: "sc-period-shortcuts",
  periodDefault: "sc-period-default",
  weekStart: "sc-week-start",
  textSize: "sc-text-size",
  textWeight: "sc-text-weight",
  font: "sc-text-font",
  contrast: "sc-contrast",
  contrastAuto: "sc-contrast-auto",
  selection: "sc-selection",
} as const;

/** Variables CSS de taille pour un conteneur de tuiles (ramenées à Moyenne sur téléphone par la classe sc-icon-sized). */
export function iconSizeVars(size: IconSize): CSSProperties {
  const [box, ico] = ICON_SIZES[size];
  return { "--sc-icon-box": `${box}px`, "--sc-icon-draw": `${ico}px` } as CSSProperties;
}
