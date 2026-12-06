/**
 * Texte (Paramètres → Personnalisation → Texte, maquette « Texte et icônes » du 06/12/2026) — règles pures,
 * utilisables côté serveur (cookies, rendu de <html>) comme dans le navigateur.
 * Taille, épaisseur, police et contraste du texte : réglages de chaque personne, retenus sur l'appareil.
 */

import { type AccentPreset, CONTRAST_INKS, PURE, type ThemeMode, contrastRatio, mixHex, resolveColors } from "./tokens";
export { CONTRAST_INKS };

/** 5 tailles : taille du texte courant en pixels (Normale = 14 px, la taille d'origine). */
export const TEXT_SIZES = { s: 13, m: 14, l: 16, xl: 18, xxl: 20 } as const;
export type TextSize = keyof typeof TEXT_SIZES;
export const DEFAULT_TEXT_SIZE: TextSize = "m";
/** Rapport appliqué à toutes les tailles de texte (titres, tableaux, menus, étiquettes) */
export const textScale = (size: TextSize) => Math.round((TEXT_SIZES[size] / TEXT_SIZES.m) * 10000) / 10000;

export const TEXT_WEIGHTS = ["normal", "strong"] as const;
export type TextWeight = (typeof TEXT_WEIGHTS)[number];
export const DEFAULT_TEXT_WEIGHT: TextWeight = "normal";

/**
 * 10 polices libres de droits, rangées dans l'application (@fontsource) : aucun appel à Google pendant l'utilisation.
 * [nom affiché, famille CSS]
 */
export const FONTS = {
  inter: ["Inter", "'Inter Variable', Inter"],
  roboto: ["Roboto", "'Roboto Variable', Roboto"],
  "open-sans": ["Open Sans", "'Open Sans Variable', 'Open Sans'"],
  lato: ["Lato", "Lato"],
  "source-sans": ["Source Sans 3", "'Source Sans 3 Variable', 'Source Sans 3'"],
  "ibm-plex": ["IBM Plex Sans", "'IBM Plex Sans Variable', 'IBM Plex Sans'"],
  "nunito-sans": ["Nunito Sans", "'Nunito Sans Variable', 'Nunito Sans'"],
  "dm-sans": ["DM Sans", "'DM Sans Variable', 'DM Sans'"],
  "public-sans": ["Public Sans", "'Public Sans Variable', 'Public Sans'"],
  atkinson: ["Atkinson Hyperlegible Next", "'Atkinson Hyperlegible Next Variable', 'Atkinson Hyperlegible Next'"],
} as const;
export type FontKey = keyof typeof FONTS;
export const FONT_KEYS = Object.keys(FONTS) as FontKey[];
export const DEFAULT_FONT: FontKey = "inter";
const FALLBACK = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
export const fontStack = (font: FontKey) => `${FONTS[font][1]}, ${FALLBACK}`;

/** Niveaux de contraste et contraste minimum d'un texte à chaque niveau */
export const CONTRASTS = { std: 4.5, hi: 7, max: 10 } as const;
export type ContrastLevel = keyof typeof CONTRASTS;
export const DEFAULT_CONTRAST: ContrastLevel = "std";


/**
 * Couleurs qui servent de texte (texte secondaire, liens or, états, étiquettes) : ajustées par l'« Ajustement automatique »
 * pour atteindre le contraste du niveau choisi.
 */
export const TEXT_COLOR_TOKENS = ["muted", "ink-2", "accent-text", "green-strong", "amber-strong", "red", "red-strong", "blue", "purple", "teal"] as const;

/** Assombrit (fond clair) ou éclaircit (fond sombre) une couleur par pas de 4 % jusqu'au contraste demandé. */
export function fitContrast(color: string, background: string, min: number): string {
  if (contrastRatio(color, background) >= min) return color;
  const toward = contrastRatio(PURE.black, background) >= contrastRatio(PURE.white, background) ? PURE.black : PURE.white;
  for (let a = 0.04; a < 1; a += 0.04) {
    const next = mixHex(color, toward, a);
    if (contrastRatio(next, background) >= min) return next;
  }
  return toward;
}

export type TextSettings = { textSize: TextSize; textWeight: TextWeight; font: FontKey; contrast: ContrastLevel; contrastAuto: "on" | "off" };
export const DEFAULT_TEXT_SETTINGS: TextSettings = { textSize: DEFAULT_TEXT_SIZE, textWeight: DEFAULT_TEXT_WEIGHT, font: DEFAULT_FONT, contrast: DEFAULT_CONTRAST, contrastAuto: "on" };

const own = (o: object, v: unknown): v is string => typeof v === "string" && Object.hasOwn(o, v);
export const isTextSize = (v: unknown): v is TextSize => own(TEXT_SIZES, v);
export const isFontKey = (v: unknown): v is FontKey => own(FONTS, v);
export const isContrastLevel = (v: unknown): v is ContrastLevel => own(CONTRASTS, v);
export const isTextWeight = (v: unknown): v is TextWeight => typeof v === "string" && (TEXT_WEIGHTS as readonly string[]).includes(v);

/** Attributs posés sur <html> : la feuille de style partagée applique taille, épaisseur et police. */
export function textAttributes(s: TextSettings): Record<string, string> {
  return { "data-text-size": s.textSize, "data-text-weight": s.textWeight, "data-font": s.font, "data-contrast": s.contrast };
}

const hex = (v: string) => (/^#[0-9a-f]{6}$/i.test(v) ? v : null);

/** Couleurs effectives d'un mode, une fois le niveau de contraste et l'ajustement automatique appliqués */
export function contrastColors(mode: ThemeMode, accent: AccentPreset, level: ContrastLevel, auto: boolean): Record<string, string> {
  const base: Record<string, string> = { ...resolveColors(mode, accent), "accent-text": resolveColors(mode, accent)["accent-strong"] };
  const inks = level === "std" ? {} : CONTRAST_INKS[level][mode];
  const out: Record<string, string> = { ...inks };
  if (!auto) return out;
  // Le texte se lit sur la carte et sur le fond de page : on vise le moins contrasté des deux
  const backgrounds = [inks.bg ?? base.bg, inks.card ?? base.card].map(hex).filter((b): b is string => b !== null);
  for (const token of TEXT_COLOR_TOKENS) {
    // Or des liens au niveau Standard : teinte d'origine gardée (décision A5 du 06/12/2026)
    if (token === "accent-text" && level === "std") continue;
    const start = hex(out[token] ?? base[token]);
    if (!start) continue;
    const fitted = backgrounds.reduce((c, b) => fitContrast(c, b, CONTRASTS[level]), start);
    if (fitted !== start) out[token] = fitted;
  }
  return out;
}

/**
 * Feuille de style du contraste, injectée dans le <head> après les jetons (#sc-contrast).
 * Sélecteurs plus précis que ceux des jetons : ils l'emportent quel que soit l'ordre des feuilles.
 */
export function contrastCss(accent: AccentPreset, level: ContrastLevel, auto: boolean): string {
  const block = (sel: string, values: Record<string, string>) =>
    Object.keys(values).length === 0 ? "" : `${sel} {\n${Object.entries(values).map(([k, v]) => `  --sc-${k}: ${v};`).join("\n")}\n}`;
  return [
    block(':root:not([data-theme="dark"]):not([data-sc-x])', contrastColors("light", accent, level, auto)),
    block(':root[data-theme="dark"]:not([data-sc-x])', contrastColors("dark", accent, level, auto)),
  ]
    .filter(Boolean)
    .join("\n");
}
