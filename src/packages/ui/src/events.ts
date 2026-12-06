/**
 * Événements (Paramètres → Personnalisation → Couleurs et Icônes d'événements, maquette « Texte et icônes » du 06/12/2026,
 * onglets 4 et 5) — règles pures, utilisables côté serveur comme dans le navigateur.
 * Réglage de l'entreprise : rangé dans la configuration versionnée (config_items « theme » / code « events »).
 */

import { type ContrastLevel, CONTRASTS, fitContrast } from "./text-settings";
import { EVENT_ROLE_COLORS, type ThemeMode, contrastRatio, onColor, resolveColors } from "./tokens";

export const EVENT_ROLES = Object.keys(EVENT_ROLE_COLORS) as EventRole[];
export type EventRole = keyof typeof EVENT_ROLE_COLORS;
export const isEventRole = (v: unknown): v is EventRole => typeof v === "string" && Object.hasOwn(EVENT_ROLE_COLORS, v);

/** Bibliothèque d'icônes (Lucide) : clé → catégorie. Les composants sont associés dans components/EventIcon.tsx. */
export const EVENT_ICON_CATEGORIES = ["status", "time", "people", "documents", "money", "stock", "system", "action"] as const;
export type EventIconCategory = (typeof EVENT_ICON_CATEGORIES)[number];
export const EVENT_ICONS = {
  "circle-check": "status", "circle-x": "status", "triangle-alert": "status", info: "status", "circle-alert": "status", "octagon-alert": "status",
  "octagon-x": "status", "badge-check": "status", "circle-help": "status", ban: "status", star: "status", flag: "status", heart: "status", "thumbs-up": "status",
  clock: "time", hourglass: "time", "alarm-clock": "time", "calendar-x": "time", calendar: "time", "calendar-clock": "time", timer: "time", history: "time", loader: "time",
  "user-plus": "people", "user-check": "people", "user-x": "people", user: "people", users: "people", "at-sign": "people", "message-square": "people", mail: "people", send: "people", phone: "people",
  "file-pen": "documents", "file-text": "documents", "file-check": "documents", "file-x": "documents", files: "documents", archive: "documents", download: "documents", upload: "documents", printer: "documents", "clipboard-check": "documents",
  receipt: "money", banknote: "money", "credit-card": "money", smartphone: "money", percent: "money", undo: "money", wallet: "money", coins: "money", "piggy-bank": "money", landmark: "money", "hand-coins": "money", tag: "money",
  package: "stock", "package-x": "stock", truck: "stock", warehouse: "stock", "arrow-left-right": "stock", barcode: "stock", "shopping-cart": "stock", boxes: "stock", "scan-line": "stock", store: "stock",
  bell: "system", "bell-ring": "system", lock: "system", "lock-open": "system", key: "system", shield: "system", "shield-check": "system", "shield-alert": "system", "log-in": "system", "log-out": "system",
  "refresh": "system", "wifi-off": "system", "cloud-check": "system", sliders: "system", zap: "system", sparkles: "system", eye: "system",
  "arrow-right": "action", pointer: "action", external: "action", "circle-plus": "action", "circle-minus": "action",
} as const satisfies Record<string, EventIconCategory>;
export type EventIconKey = keyof typeof EVENT_ICONS;
export const EVENT_ICON_KEYS = Object.keys(EVENT_ICONS) as EventIconKey[];
export const isEventIconKey = (v: unknown): v is EventIconKey => typeof v === "string" && Object.hasOwn(EVENT_ICONS, v);

/** Les 38 événements : groupe, couleur par défaut, icône par défaut. Échec de connexion en orange (Alerte), compte bloqué en rouge : décision du 04/12/2026 */
export const EVENT_GROUPS = ["status", "sales", "stock", "documents", "people", "security"] as const;
export type EventGroup = (typeof EVENT_GROUPS)[number];
export const EVENTS = {
  succes: ["status", "succes", "circle-check"], echec: ["status", "echec", "circle-x"], alerte: ["status", "alerte", "triangle-alert"],
  validation: ["status", "validation", "clock"], evenement: ["status", "evenement", "info"], action: ["status", "action", "arrow-right"],
  vente: ["sales", "succes", "receipt"], payok: ["sales", "succes", "banknote"], payko: ["sales", "echec", "credit-card"],
  momo: ["sales", "evenement", "smartphone"], remise: ["sales", "alerte", "percent"], avoir: ["sales", "alerte", "undo"],
  stockbas: ["stock", "alerte", "package"], rupture: ["stock", "echec", "package-x"], reception: ["stock", "succes", "truck"],
  transfert: ["stock", "evenement", "arrow-left-right"], inventaire: ["stock", "succes", "clipboard-check"], prix: ["stock", "alerte", "tag"],
  brouillon: ["documents", "neutre", "file-pen"], encours: ["documents", "evenement", "loader"], attente: ["documents", "validation", "hourglass"],
  annule: ["documents", "neutre", "ban"], archive: ["documents", "neutre", "archive"], echeance: ["documents", "alerte", "alarm-clock"],
  retard: ["documents", "echec", "calendar-x"], export: ["documents", "action", "download"], impression: ["documents", "neutre", "printer"],
  invitation: ["people", "evenement", "user-plus"], mention: ["people", "action", "at-sign"], commentaire: ["people", "evenement", "message-square"],
  assignation: ["people", "validation", "user-check"],
  connexion: ["security", "evenement", "log-in"], echecco: ["security", "alerte", "lock"], bloque: ["security", "echec", "octagon-x"],
  droits: ["security", "alerte", "shield"], horsligne: ["security", "alerte", "wifi-off"], synchro: ["security", "succes", "cloud-check"],
  nouveaute: ["security", "action", "sparkles"],
} as const satisfies Record<string, readonly [EventGroup, EventRole, EventIconKey]>;
export type EventKey = keyof typeof EVENTS;
export const EVENT_KEYS = Object.keys(EVENTS) as EventKey[];
export const isEventKey = (v: unknown): v is EventKey => typeof v === "string" && Object.hasOwn(EVENTS, v);

export const EVENT_ICON_STYLES = ["trait", "douce", "plein", "carre"] as const;
export type EventIconStyle = (typeof EVENT_ICON_STYLES)[number];

export type EventTheme = {
  /** Couleur de chaque type de message */
  colors: Record<EventRole, string>;
  iconStyle: EventIconStyle;
  /** Icônes changées (les autres gardent l'icône d'origine) */
  icons: Partial<Record<EventKey, EventIconKey>>;
  /** Icônes de la même couleur que le texte (recommandé), sinon couleurs propres aux icônes */
  iconsLinked: boolean;
  iconColors: Record<EventRole, string>;
};
const defaults = () => Object.fromEntries(EVENT_ROLES.map((r) => [r, EVENT_ROLE_COLORS[r][0]])) as Record<EventRole, string>;
export const DEFAULT_EVENT_THEME: EventTheme = { colors: defaults(), iconStyle: "douce", icons: {}, iconsLinked: true, iconColors: defaults() };

const HEX = /^#[0-9a-f]{6}$/;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const colorsOf = (v: unknown) => {
  const o = obj(v);
  return Object.fromEntries(EVENT_ROLES.map((r) => {
    const c = typeof o[r] === "string" ? (o[r] as string).toLowerCase() : "";
    return [r, HEX.test(c) ? c : EVENT_ROLE_COLORS[r][0]];
  })) as Record<EventRole, string>;
};
/** Réglage lu en base (ou reçu) : toute valeur inconnue revient à la valeur d'origine. */
export function normalizeEventTheme(v: unknown): EventTheme {
  const o = obj(v);
  const icons = Object.fromEntries(Object.entries(obj(o.icons)).filter(([k, i]) => isEventKey(k) && isEventIconKey(i) && EVENTS[k][2] !== i));
  return {
    colors: colorsOf(o.colors),
    iconStyle: (EVENT_ICON_STYLES as readonly unknown[]).includes(o.iconStyle) ? (o.iconStyle as EventIconStyle) : "douce",
    icons,
    iconsLinked: o.iconsLinked !== false,
    iconColors: colorsOf(o.iconColors),
  };
}
export const eventIcon = (theme: EventTheme, key: EventKey): EventIconKey => theme.icons[key] ?? EVENTS[key][2];

/** Teinte (0–360°) d'une couleur, pour repérer Succès et Échec trop proches */
export function hue(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
export function hueGap(a: string, b: string): number {
  const d = Math.abs(hue(a) - hue(b));
  return Math.min(d, 360 - d);
}

/** Fond sur lequel les messages sont lus, en clair et en sombre */
export const eventBackground = (mode: ThemeMode) => resolveColors(mode)["card"];
/** Couleur effective d'un type de message : ajustée au contraste du niveau choisi si l'ajustement automatique est actif */
export function effectiveEventColor(color: string, mode: ThemeMode, level: ContrastLevel, auto: boolean, min: number = CONTRASTS[level]): string {
  return auto ? fitContrast(color, eventBackground(mode), min) : color;
}
export const eventContrast = (color: string, mode: ThemeMode) => contrastRatio(color, eventBackground(mode));

/** Feuille de style des événements (#sc-events) : --sc-ev-<rôle> (texte) et --sc-evi-<rôle> (icônes), en clair et en sombre */
export function eventCss(theme: EventTheme, level: ContrastLevel, auto: boolean): string {
  const block = (mode: ThemeMode) =>
    EVENT_ROLES.flatMap((r) => {
      const text = effectiveEventColor(theme.colors[r], mode, level, auto);
      const icon = theme.iconsLinked ? text : effectiveEventColor(theme.iconColors[r], mode, level, auto, 3);
      return [`  --sc-ev-${r}: ${text};`, `  --sc-evi-${r}: ${icon};`, `  --sc-evon-${r}: ${onColor(icon)};`];
    }).join("\n");
  return `:root:not([data-theme="dark"]) {\n${block("light")}\n}\n:root[data-theme="dark"] {\n${block("dark")}\n}`;
}
