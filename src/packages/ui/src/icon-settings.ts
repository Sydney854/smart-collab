/**
 * Réglages d'apparence (Paramètres → Apparence, 05_UI_UX/ICONES_MODULES.md § 5) — règles pures,
 * utilisables côté serveur (lecture des cookies) comme dans le navigateur.
 * Style des icônes de modules, taille des icônes, présentation de l'assistant de choix des modules.
 * Retenus d'abord dans le navigateur (listes fermées : toute autre valeur est ignorée),
 * puis dans le profil quand la connexion existera (lot 1).
 */

import type { CSSProperties } from "react";
import { ICON_PALETTES, type IconPalette } from "./tokens";
import { DEFAULT_TEXT_SETTINGS, type TextSettings, isContrastLevel, isFontKey, isTextSize, isTextWeight } from "./text-settings";

/** Palettes de marque des icônes (Smart Collab par défaut, décision du 01/12/2026) */
export const DEFAULT_ICON_PALETTE: IconPalette = "smart";
export function isIconPalette(value: unknown): value is IconPalette {
  return typeof value === "string" && Object.hasOwn(ICON_PALETTES, value);
}

// Pastille retirée le 01/12/2026, rétablie le 06/12/2026 sous le nom « Pastille douce » et choisie par défaut (décision T4)
export const ICON_STYLES = ["trait", "bi", "multi", "grad", "duo", "pill"] as const;
export type IconStyle = (typeof ICON_STYLES)[number];
/** Style par défaut (E · Pastille douce, décision T4 du 06/12/2026), modifiable par l'entreprise. */
export const DEFAULT_ICON_STYLE: IconStyle = "pill";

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
  /** Raccourcis de la barre de période, séparés par des virgules (voir parsePeriodShortcuts) */
  periodShortcuts: string;
  periodDefault: PeriodShortcut;
  weekStart: WeekStart;
};

/** Lit les réglages (cookies ou autre source), valeurs par défaut sinon. */
export function readAppearance(get: (name: string) => string | undefined, companyDefaultStyle: IconStyle = DEFAULT_ICON_STYLE): Appearance {
  const style = get(APPEARANCE_COOKIES.iconStyle);
  const palette = get(APPEARANCE_COOKIES.iconPalette);
  const veil = get(APPEARANCE_COOKIES.overviewVeil);
  const iconSz = get(APPEARANCE_COOKIES.iconSize);
  const wizard = get(APPEARANCE_COOKIES.wizardLayout);
  const bar = get(APPEARANCE_COOKIES.barPosition);
  const shortcuts = parsePeriodShortcuts(get(APPEARANCE_COOKIES.periodShortcuts));
  const def = get(APPEARANCE_COOKIES.periodDefault);
  const week = get(APPEARANCE_COOKIES.weekStart);
  const size = get(APPEARANCE_COOKIES.textSize);
  const weight = get(APPEARANCE_COOKIES.textWeight);
  const font = get(APPEARANCE_COOKIES.font);
  const contrast = get(APPEARANCE_COOKIES.contrast);
  const auto = get(APPEARANCE_COOKIES.contrastAuto);
  return {
    textSize: isTextSize(size) ? size : DEFAULT_TEXT_SETTINGS.textSize,
    textWeight: isTextWeight(weight) ? weight : DEFAULT_TEXT_SETTINGS.textWeight,
    font: isFontKey(font) ? font : DEFAULT_TEXT_SETTINGS.font,
    contrast: isContrastLevel(contrast) ? contrast : DEFAULT_TEXT_SETTINGS.contrast,
    contrastAuto: auto === "off" ? "off" : "on",
    periodShortcuts: shortcuts.join(","),
    // Le raccourci par défaut doit faire partie des raccourcis affichés
    periodDefault: isPeriodShortcut(def) && shortcuts.includes(def) ? def : shortcuts.includes(DEFAULT_PERIOD_DEFAULT) ? DEFAULT_PERIOD_DEFAULT : (shortcuts[0] as PeriodShortcut),
    weekStart: isWeekStart(week) ? week : DEFAULT_WEEK_START,
    barPosition: isBarPosition(bar) ? bar : DEFAULT_BAR_POSITION,
    iconStyle: isIconStyle(style) ? style : companyDefaultStyle,
    iconPalette: isIconPalette(palette) ? palette : DEFAULT_ICON_PALETTE,
    overviewVeil: oneOf(OVERVIEW_VEILS, veil) ? veil : "clear",
    iconSize: isIconSize(iconSz) ? iconSz : DEFAULT_ICON_SIZE,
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
  periodShortcuts: "sc-period-shortcuts",
  periodDefault: "sc-period-default",
  weekStart: "sc-week-start",
  textSize: "sc-text-size",
  textWeight: "sc-text-weight",
  font: "sc-text-font",
  contrast: "sc-contrast",
  contrastAuto: "sc-contrast-auto",
} as const;

/** Variables CSS de taille pour un conteneur de tuiles (ramenées à Moyenne sur téléphone par la classe sc-icon-sized). */
export function iconSizeVars(size: IconSize): CSSProperties {
  const [box, ico] = ICON_SIZES[size];
  return { "--sc-icon-box": `${box}px`, "--sc-icon-draw": `${ico}px` } as CSSProperties;
}
