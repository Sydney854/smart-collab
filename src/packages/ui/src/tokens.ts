/**
 * Jetons de design Smart Collab — SOURCE UNIQUE des couleurs.
 *
 * Valeurs du thème clair : 05_UI_UX/DESIGN_TOKENS.md (relevées dans le prototype).
 * Valeurs du thème sombre et jetons ajoutés : proposition du lot 0, à valider.
 *
 * Ce fichier est le SEUL endroit du code où une couleur est écrite en dur
 * (un test automatique le vérifie). Il produit deux familles de variables CSS :
 *  - nos jetons, préfixés `--sc-` (ex. `--sc-accent` = l'or) ;
 *  - les noms attendus par shadcn/ui (`--primary`, `--background`, `--sidebar`…),
 *    qui pointent vers nos jetons (table SHADCN_MAPPING ci-dessous).
 */

export const THEME_MODES = ["light", "dark"] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export const COLOR_TOKENS = [
  "nav-1",
  "nav-2",
  "nav-text",
  "nav-text-active",
  "nav-hover",
  "nav-line",
  "accent",
  "accent-strong",
  "on-accent",
  "on-strong",
  "ink",
  "ink-2",
  "muted",
  "faint",
  "bg",
  "card",
  "hover",
  "line",
  "blue",
  "blue-l",
  "green",
  "green-l",
  "green-strong",
  "amber",
  "amber-l",
  "amber-strong",
  "red",
  "red-l",
  "red-strong",
  "purple",
  "purple-l",
  "teal",
  "teal-l",
  "orange",
  "orange-l",
  "orange-strong",
  "pink",
  "pink-l",
  "pink-strong",
  "print",
  "overlay",
] as const;
export type ColorToken = (typeof COLOR_TOKENS)[number];

export const colors: Record<ThemeMode, Record<ColorToken, string>> = {
  light: {
    "nav-1": "#0c1e37",
    "nav-2": "#132a4b",
    "nav-text": "#a7b6cc",
    "nav-text-active": "#ffffff",
    "nav-hover": "rgba(255, 255, 255, 0.08)",
    "nav-line": "rgba(255, 255, 255, 0.1)",
    accent: "#d9a441",
    "accent-strong": "#c08d2e",
    // Texte posé sur l'or : foncé pour rester lisible (contraste AA)
    "on-accent": "#16233a",
    // Texte posé sur une couleur franche (rouge, bleu…)
    "on-strong": "#ffffff",
    ink: "#16233a",
    "ink-2": "#3d4d66",
    muted: "#7b8aa1",
    faint: "#a8b4c5",
    bg: "#f4f7fb",
    card: "#ffffff",
    hover: "#eef2f8",
    line: "#e6ecf4",
    blue: "#2563eb",
    "blue-l": "#e8f0fe",
    green: "#10b981",
    "green-l": "#e6f8f1",
    // Texte vert lisible sur fond clair (contraste ≥ 4,5:1, décision R5 du 05/12/2026)
    "green-strong": "#047857",
    amber: "#f59e0b",
    "amber-l": "#fef4e2",
    // Texte orange lisible sur fond clair (contraste AA), pour les alertes
    "amber-strong": "#b45309",
    red: "#ef4444",
    "red-l": "#fdeaea",
    // Texte rouge lisible sur fond clair (6,5 : 1), pour les erreurs et les montants négatifs (décision A4 du 06/12/2026)
    "red-strong": "#b91c1c",
    purple: "#7c3aed",
    "purple-l": "#f1ecfe",
    teal: "#0d9488",
    "teal-l": "#e3f5f3",
    // Orange et rose : étiquettes des segments clients (décision du 19/12/2026) ; texte « strong » lisible sur fond clair
    orange: "#ea580c",
    "orange-l": "#fff0e6",
    "orange-strong": "#c2410c",
    pink: "#db2777",
    "pink-l": "#fdebf3",
    "pink-strong": "#be185d",
    print: "#1e4d8f",
    overlay: "rgba(12, 30, 55, 0.45)",
  },
  dark: {
    "nav-1": "#08152a",
    "nav-2": "#0d1d36",
    "nav-text": "#a7b6cc",
    "nav-text-active": "#ffffff",
    "nav-hover": "rgba(255, 255, 255, 0.08)",
    "nav-line": "rgba(255, 255, 255, 0.08)",
    accent: "#d9a441",
    "accent-strong": "#e6b65a",
    "on-accent": "#16233a",
    "on-strong": "#ffffff",
    ink: "#e6edf7",
    "ink-2": "#b8c4d6",
    muted: "#8a99b0",
    faint: "#5f6f87",
    bg: "#0b1220",
    card: "#131c2e",
    hover: "#1b2639",
    line: "#24324a",
    blue: "#60a5fa",
    "blue-l": "#13233f",
    green: "#34d399",
    "green-l": "#0f2e26",
    "green-strong": "#34d399",
    amber: "#fbbf24",
    "amber-l": "#33270f",
    "amber-strong": "#fbbf24",
    red: "#f87171",
    "red-l": "#3a1717",
    "red-strong": "#f87171",
    purple: "#a78bfa",
    "purple-l": "#241a3d",
    teal: "#2dd4bf",
    "teal-l": "#0e2b2a",
    orange: "#fb923c",
    "orange-l": "#3a2010",
    "orange-strong": "#fb923c",
    pink: "#f472b6",
    "pink-l": "#3a1428",
    "pink-strong": "#f472b6",
    print: "#1e4d8f",
    overlay: "rgba(0, 0, 0, 0.6)",
  },
};

/**
 * Correspondance entre les noms shadcn/ui et nos jetons.
 * Attention au vocabulaire : chez shadcn, `primary` est la couleur principale (notre or)
 * et `accent` est le fond de survol ; `muted-foreground` est notre texte discret.
 */
export const SHADCN_MAPPING = {
  background: "bg",
  foreground: "ink",
  card: "card",
  "card-foreground": "ink",
  popover: "card",
  "popover-foreground": "ink",
  primary: "accent",
  "primary-foreground": "on-accent",
  secondary: "hover",
  "secondary-foreground": "ink",
  muted: "bg",
  "muted-foreground": "muted",
  accent: "hover",
  "accent-foreground": "ink",
  destructive: "red-strong",
  border: "line",
  input: "line",
  ring: "accent",
  "chart-1": "accent",
  "chart-2": "blue",
  "chart-3": "green",
  "chart-4": "purple",
  "chart-5": "teal",
  sidebar: "nav-1",
  "sidebar-foreground": "nav-text",
  "sidebar-primary": "accent",
  "sidebar-primary-foreground": "on-accent",
  "sidebar-accent": "nav-hover",
  "sidebar-accent-foreground": "nav-text-active",
  "sidebar-border": "nav-line",
  "sidebar-ring": "accent",
} as const satisfies Record<string, ColorToken>;
export type ShadcnColor = keyof typeof SHADCN_MAPPING;

/**
 * Couleur principale = couleur de sélection (fusion du 08/12/2026) : un seul réglage colore les boutons principaux,
 * les liens et tout ce qui est choisi. Vert par défaut. Une teinte pour le clair et une pour le sombre (texte ≥ 4,5:1).
 * L'Or a une seule teinte (#b5842b, un peu plus foncée que l'or d'origine) pour que la bordure de sélection reste
 * visible (3,3:1) ; ses liens gardent la teinte d'origine (décision A5 du 06/12/2026).
 */
export const ACCENT_PRESETS = {
  green: { accent: "#15803d", strong: "#166534", on: "#ffffff", dark: "#4ade80", darkStrong: "#4ade80", onDark: "#052e16" },
  gold: { accent: "#b5842b", strong: "#c08d2e", on: "#16233a", dark: "#d9a441", darkStrong: "#e6b65a", onDark: "#16233a" },
  blue: { accent: "#2563eb", strong: "#1d4ed8", on: "#ffffff", dark: "#60a5fa", darkStrong: "#60a5fa", onDark: "#0b1a33" },
  teal: { accent: "#0f766e", strong: "#115e59", on: "#ffffff", dark: "#2dd4bf", darkStrong: "#2dd4bf", onDark: "#042f2e" },
  purple: { accent: "#7c3aed", strong: "#6d28d9", on: "#ffffff", dark: "#a78bfa", darkStrong: "#a78bfa", onDark: "#1e1036" },
  coral: { accent: "#c2410c", strong: "#9a3412", on: "#ffffff", dark: "#fb923c", darkStrong: "#fb923c", onDark: "#2a1205" },
} as const;
export type AccentPreset = keyof typeof ACCENT_PRESETS;
export const DEFAULT_ACCENT: AccentPreset = "teal";

/**
 * Couleur de sélection (décision du 08/12/2026) : bordure et coche des cartes choisies, rubrique et élément du menu
 * en cours, interrupteurs, cases cochées, onglet actif… Réglable dans Paramètres → Personnalisation, turquoise par défaut (10/12/2026, vert avant) ;
 * l'administrateur peut en faire le choix par défaut de l'entreprise (clic droit).
 */
export const SELECTION_COLORS = Object.fromEntries(
  // Une seule liste : la couleur de sélection est la couleur principale (fusion du 08/12/2026)
  (Object.keys(ACCENT_PRESETS) as AccentPreset[]).map((k) => {
    const p = ACCENT_PRESETS[k];
    return [k, { color: p.accent, on: p.on, dark: p.dark, onDark: p.onDark }];
  }),
) as Record<AccentPreset, { color: string; on: string; dark: string; onDark: string }>;
export type SelectionColor = AccentPreset;
export const DEFAULT_SELECTION: SelectionColor = "teal";
export function isSelectionColor(value: unknown): value is SelectionColor {
  return typeof value === "string" && Object.hasOwn(ACCENT_PRESETS, value);
}
/** Variables CSS de la couleur de sélection : choisie par l'attribut data-selection sur <html> */
export function selectionCss(): string {
  return (Object.keys(SELECTION_COLORS) as SelectionColor[])
    .flatMap((k) => {
      const c = SELECTION_COLORS[k];
      const light = k === DEFAULT_SELECTION ? `:root, :root[data-selection="${k}"]` : `:root[data-selection="${k}"]`;
      const dark = k === DEFAULT_SELECTION ? `:root[data-theme="dark"], :root[data-theme="dark"][data-selection="${k}"]` : `:root[data-theme="dark"][data-selection="${k}"]`;
      return [`${light} { --sc-selection: ${c.color}; --sc-on-selection: ${c.on}; }`, `${dark} { --sc-selection: ${c.dark}; --sc-on-selection: ${c.onDark}; }`];
    })
    .join("\n");
}

export const shape = {
  fontFamily:
    "'Inter Variable', Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  radiusCard: 12,
  radiusControl: 8,
  sidebarWidth: 240,
  shadowCard: "0 1px 2px rgba(16,35,64,.04), 0 1px 3px rgba(16,35,64,.06)",
} as const;

export function isThemeMode(value: unknown): value is ThemeMode {
  return typeof value === "string" && (THEME_MODES as readonly string[]).includes(value);
}

export function isAccentPreset(value: unknown): value is AccentPreset {
  // Liste fermée : « in » accepterait aussi des noms internes comme « toString »
  return typeof value === "string" && Object.hasOwn(ACCENT_PRESETS, value);
}

/** Palette effective : thème + couleur principale choisie. */
export function resolveColors(mode: ThemeMode, accent: AccentPreset = DEFAULT_ACCENT) {
  const p = ACCENT_PRESETS[accent];
  const dark = mode === "dark";
  return {
    ...colors[mode],
    accent: dark ? p.dark : p.accent,
    "accent-strong": dark ? p.darkStrong : p.strong,
    "on-accent": dark ? p.onDark : p.on,
  } satisfies Record<ColorToken, string>;
}

function block(selector: string, values: Record<string, string>) {
  const lines = Object.entries(values).map(([k, v]) => `  --${k}: ${v};`);
  return `${selector} {\n${lines.join("\n")}\n}`;
}

function prefixed(values: Record<string, string>) {
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [`sc-${k}`, v]));
}

/**
 * Feuille de style des variables CSS, injectée dans le <head> par l'application.
 * Le thème sombre s'active avec l'attribut `data-theme="dark"` sur <html>.
 */
export function cssVariables(accent: AccentPreset = DEFAULT_ACCENT): string {
  const common = {
    "sc-font": shape.fontFamily,
    "sc-shadow-card": shape.shadowCard,
    radius: `${shape.radiusControl}px`,
    "sc-radius-card": `${shape.radiusCard}px`,
    "sidebar-width": `${shape.sidebarWidth}px`,
  };
  const semantic = Object.fromEntries(Object.entries(SHADCN_MAPPING).map(([name, token]) => [name, `var(--sc-${token})`]));
  return [
    // Texte « or » : couleur principale d'origine dans les deux modes (choix A5 du 06/12/2026, qui annule R5 pour l'or ; contraste 2,8:1 en clair)
    block(":root", { ...common, ...prefixed(resolveColors("light", accent)), ...semantic, "sc-accent-text": "var(--sc-accent-strong)" }),
    block(':root[data-theme="dark"]', { ...prefixed(resolveColors("dark", accent)), "sc-accent-text": "var(--sc-accent-strong)" }),
    // Planche d'étiquettes : reste « papier blanc » même en thème sombre (D3 du 13/12/2026)
    block("[data-paper]", { ...prefixed(resolveColors("light", accent)), ...semantic, "sc-accent-text": "var(--sc-accent-strong)" }),
    ':root { color-scheme: light; }\n:root[data-theme="dark"] { color-scheme: dark; }\n[data-paper] { color-scheme: light; }',
    selectionCss(),
  ].join("\n");
}

/* ------------------------------------------------------------------------------------------
 * Icônes illustrées des modules (05_UI_UX/ICONES_MODULES.md, validé le 26/11/2026).
 * Ces couleurs ne servent QU'aux tuiles des modules (mosaïque, App Store, assistant).
 * ---------------------------------------------------------------------------------------- */

/** Palette des modules : chaque module a une couleur propre et un trio pris dans cette liste. */
export const MODULE_PALETTE = {
  gold: "#d9a13b",
  coral: "#e2674a",
  teal: "#1e9e8f",
  blue: "#3478c6",
  orange: "#ee8a2a",
  green: "#2f9a5c",
  violet: "#7b5ac8",
  pink: "#d1508a",
  plum: "#a24e9a",
  sky: "#2a9fd6",
  indigo: "#4a5bd0",
  // Ajoutées avec les dessins validés le 01/12/2026 (icones-modules-valides.json)
  navy: "#33467a",
  sand: "#f0d49a",
  // Rouge du point du Centre de contrôle et des Rapports & BI (01/12/2026)
  red: "#d63c3c",
} as const;
export type ModuleColor = keyof typeof MODULE_PALETTE;

/** Encres des icônes, en clair et en sombre (bleu marine éclairci en sombre pour rester lisible). */
export const ICON_INKS: Record<ThemeMode, { navy: string; navyMulti: string; white: string; hole: string }> = {
  light: { navy: "#1e2a4a", navyMulti: "#2b3a67", white: "#ffffff", hole: "#ffffff" },
  dark: { navy: "#3b4e7e", navyMulti: "#3b4e7e", white: "#ffffff", hole: "#131c2e" },
};

/**
 * Palettes de marque des icônes (Paramètres → Apparence, validées le 01/12/2026) : chaque palette redonne une teinte
 * à chaque couleur des icônes ; le dessin ne change pas. « smart » = couleurs d'origine (par défaut).
 */
export const ICON_PALETTES = {
  smart: {  },
  // Éclat : couleurs des icônes Présences et RH fournies par la cheffe de projet (remplace Kente, 01/12/2026)
  eclat: { gold: "#f7a21b", coral: "#f57c2a", teal: "#17b5a5", blue: "#1e88e5", orange: "#f59e0b", green: "#14b8a6", violet: "#9c27b0", pink: "#d63aaf", plum: "#7b1fa2", sky: "#29b6f6", indigo: "#5e35b1", navy: "#4a148c", sand: "#ffd08a", red: "#e53935" },
  ivoire: { gold: "#f7a21b", coral: "#f77f00", teal: "#009e60", blue: "#12213f", orange: "#f77f00", green: "#009e60", violet: "#0b6e4f", pink: "#f9a03f", plum: "#12213f", sky: "#00b377", indigo: "#12213f", navy: "#12213f", sand: "#fad7a0", red: "#e4572e" },
} as const satisfies Record<string, Partial<Record<ModuleColor, string>>>;
export type IconPalette = keyof typeof ICON_PALETTES;
/** Couleurs des icônes pour une palette (les couleurs non redéfinies gardent leur teinte d'origine) */
export function paletteColors(palette: IconPalette = "smart"): Record<ModuleColor, string> {
  return { ...MODULE_PALETTE, ...ICON_PALETTES[palette] };
}
/** Vert de validation des icônes (rôle « ok », coche du Stock et du Centre de contrôle) */
export const ICON_OK = "#1f9d55";

/** Mélange deux couleurs #rrggbb (a = 0 : première, a = 1 : seconde). */
export function mixHex(from: string, to: string, a: number): string {
  const rgb = (h: string) => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
  const p = rgb(from);
  const q = rgb(to);
  return `#${p.map((v, i) => Math.round(v + (q[i] - v) * a).toString(16).padStart(2, "0")).join("")}`;
}
export const tintHex = (hex: string, a: number) => mixHex(hex, "#ffffff", a);
export const shadeHex = (hex: string, a: number) => mixHex(hex, "#000000", a);

/**
 * E-mails (modèle C · Liseré latéral, décision du 05/12/2026) : palettes proposées dans Paramètres → Apparence → E-mails.
 * [principale (liseré), accent (logo, bouton, code)]. Par défaut : les couleurs choisies par la cheffe de projet.
 */
export const EMAIL_PALETTES = {
  default: ["#0b296f", "#0b009e"],
  smart: ["#16213a", "#d19a2e"],
  eclat: ["#4a148c", "#f7a21b"],
  ivoire: ["#12213f", "#f77f00"],
  vert: ["#0b6e4f", "#009e60"],
} as const satisfies Record<string, readonly [string, string]>;
export type EmailPalette = keyof typeof EMAIL_PALETTES | "custom";
export const DEFAULT_EMAIL_PALETTE = "default" satisfies EmailPalette;
/** Couleurs fixes des e-mails (fond blanc pour rester lisible dans toutes les messageries) */
export const EMAIL_INKS = { text: "#18202f", muted: "#667085", soft: "#475467", line: "#e2e7ee", foot: "#f3f6fa", paper: "#ffffff", dark: "#1b1406" } as const;

/** Luminance relative et contraste (WCAG 2) entre deux couleurs #rrggbb */
export function contrastRatio(a: string, b: string): number {
  const lum = (h: string) => {
    const c = [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** Texte lisible sur une couleur : blanc ou presque noir, celui qui contraste le plus */
export const onColor = (hex: string) => (contrastRatio(hex, EMAIL_INKS.paper) >= contrastRatio(hex, EMAIL_INKS.dark) ? EMAIL_INKS.paper : EMAIL_INKS.dark);

/** Noir et blanc purs (ajustement automatique du contraste, Paramètres → Personnalisation → Texte) */
export const PURE = { black: "#000000", white: "#ffffff" } as const;

/** Contraste Renforcé et Maximal (maquette « Texte et icônes » du 06/12/2026) : couleurs de texte et de bordure propres à chaque niveau (Standard = couleurs d'origine de Smart Collab) */
export const CONTRAST_INKS: Record<"hi" | "max", Record<ThemeMode, Record<string, string>>> = {
  hi: {
    light: { ink: "#0b1220", "ink-2": "#263147", muted: "#3f4a5e", line: "#b8c1cf" },
    dark: { ink: "#f5f7fb", "ink-2": "#dde2eb", muted: "#c4cbd8", line: "#4a5672" },
  },
  max: {
    light: { ink: "#000000", "ink-2": "#141a24", muted: "#1f2733", line: "#6b7485" },
    dark: { ink: "#ffffff", "ink-2": "#f0f2f6", muted: "#e2e6ee", line: "#8a93a6", bg: "#000000", card: "#0b0d12" },
  },
};

/**
 * Couleurs des événements (maquette « Texte et icônes » du 06/12/2026, onglet 4) : une couleur par type de message,
 * pour le texte, les étiquettes, les icônes et les bandeaux. [couleur par défaut, 5 couleurs proposées]
 */
export const EVENT_ROLE_COLORS = {
  action: ["#2f5bd3", ["#2f5bd3", "#c98a1e", "#0f766e", "#7c3aed", "#3b82f6"]],
  evenement: ["#0e7490", ["#0e7490", "#2f5bd3", "#475569", "#0369a1", "#4a5bd0"]],
  // Orange vif de la maquette B du journal d'audit (démonstration du 11/12/2026), au lieu de #b45309 jugé terne
  alerte: ["#c2410c", ["#c2410c", "#ea580c", "#ca8a04", "#b45309", "#a16207"]],
  validation: ["#7c3aed", ["#7c3aed", "#a24e9a", "#4a5bd0", "#0e7490", "#9333ea"]],
  succes: ["#15803d", ["#15803d", "#2f9a5c", "#047857", "#0f766e", "#4d7c0f"]],
  echec: ["#b91c1c", ["#b91c1c", "#dc2626", "#be123c", "#c2410c", "#9f1239"]],
  neutre: ["#475569", ["#475569", "#64748b", "#334155", "#57534e", "#52525b"]],
} as const satisfies Record<string, readonly [string, readonly string[]]>;
