import { DEFAULT_ICON_PALETTE, DEFAULT_ICON_STYLE, isIconPalette, isIconStyle } from "@smart-collab/ui/appearance";
import type { IconPalette, IconStyle, ModuleIconKey } from "@smart-collab/ui";
import { z } from "zod";
import { SUPABASE_URL } from "../supabase/config";

/**
 * Page de connexion personnalisable (décision du 10/12/2026) : l'écran reste le même, seul le panneau de gauche change.
 * « current » : panneau actuel (par défaut) ; « images » : jusqu'à 10 images de 4 Mo qui défilent au hasard ;
 * « modules » : groupes de modules de Smart Collab, un groupe tiré au hasard puis les suivants.
 * La base revérifie tout (fonction set_login_page) : ces règles évitent seulement d'envoyer un choix refusé.
 */
export const LOGIN_MODES = ["current", "images", "modules"] as const;
export type LoginMode = (typeof LOGIN_MODES)[number];

export const MAX_IMAGES = 10;
/** Conseil affiché : au moins 5 images pour un défilement varié (demande du 10/12/2026) */
export const ADVISED_IMAGES = 5;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export const MAX_GROUPS = 8;
export const MAX_PER_GROUP = 8;
export const DELAY = { min: 4, max: 20, initial: 6 } as const;
export const VEIL = { min: 0, max: 70, initial: 30 } as const;
export const LOGIN_BUCKET = "login-images";

/** Modules présentables (Applications, Paramètres et Composants ne sont pas des métiers : écartés) */
export const SHOWCASE_MODULES = [
  "dashboard",
  "sales",
  "pos",
  "stock",
  "purchases",
  "partners",
  "crm",
  "finance",
  "accounting",
  "billing",
  "reports",
  "hr-employees",
  "hr-attendance",
  "hr-payroll",
  "timesheets",
  "project",
  "worksite",
  "sites",
  "transfers",
  "control",
  "studio",
] as const satisfies readonly ModuleIconKey[];
export type ShowcaseModule = (typeof SHOWCASE_MODULES)[number];

/** Groupes proposés au premier choix de « Modules » : modifiables ensuite */
export const SUGGESTED_GROUPS: ShowcaseModule[][] = [
  ["sales", "pos", "stock", "purchases"],
  ["finance", "accounting", "billing", "reports"],
  ["hr-employees", "hr-attendance", "hr-payroll", "timesheets"],
  ["project", "worksite", "crm", "partners"],
];

export type LoginPageConfig = { mode: LoginMode; images: string[]; groups: ShowcaseModule[][]; delay: number; veil: number };
export const DEFAULT_LOGIN_PAGE: LoginPageConfig = { mode: "current", images: [], groups: [], delay: DELAY.initial, veil: VEIL.initial };

const imagePath = z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/);
const group = z.array(z.enum(SHOWCASE_MODULES)).min(1).max(MAX_PER_GROUP);
export const LoginPageSchema = z
  .object({
    mode: z.enum(LOGIN_MODES),
    images: z.array(imagePath).max(MAX_IMAGES),
    groups: z.array(group).max(MAX_GROUPS),
    delay: z.number().int().min(DELAY.min).max(DELAY.max),
    veil: z.number().int().min(VEIL.min).max(VEIL.max),
  })
  .strict()
  .refine((p) => (p.mode !== "images" || p.images.length > 0) && (p.mode !== "modules" || p.groups.length > 0));

/** Lecture tolérante (ce que renvoie la base, ou un cookie de démonstration) : tout écart ramène au panneau actuel */
export function normalizeLoginPage(raw: unknown): LoginPageConfig {
  const parsed = LoginPageSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_LOGIN_PAGE;
}

/** Adresse publique d'une image (stockage Supabase, dossier de l'entreprise) */
export const imageUrl = (path: string) => `${SUPABASE_URL}/storage/v1/object/public/${LOGIN_BUCKET}/${path}`;

/** Ordre au hasard (Fisher-Yates) ; `random` remplaçable pour les tests */
export function shuffle<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Icônes des tuiles de la page de connexion : style et palette choisis par défaut par l'entreprise
 * (Personnalisation → Icônes, clic droit) ; sans choix : Multicolore et Ivoire (décision du 10/12/2026).
 */
export type LoginIcons = { style: IconStyle; palette: IconPalette };
export const LOGIN_ICONS_FALLBACK: LoginIcons = { style: DEFAULT_ICON_STYLE, palette: DEFAULT_ICON_PALETTE };
export function loginIcons(defaults: { iconStyle?: unknown; iconPalette?: unknown } | null | undefined): LoginIcons {
  const style = defaults?.iconStyle;
  const palette = defaults?.iconPalette;
  return { style: isIconStyle(style) ? style : LOGIN_ICONS_FALLBACK.style, palette: isIconPalette(palette) ? palette : LOGIN_ICONS_FALLBACK.palette };
}

/** Ce que reçoit la page de connexion : réglage + point de départ tiré au hasard côté serveur (aucun saut à l'affichage) */
export type LoginShowcase = LoginPageConfig & { order: number[]; icons?: LoginIcons };

export function prepareShowcase(page: LoginPageConfig, random: () => number = Math.random): LoginShowcase | null {
  if (page.mode === "images" && page.images.length) return { ...page, order: shuffle(page.images.map((_, i) => i), random) };
  if (page.mode === "modules" && page.groups.length) {
    // Un groupe au hasard, puis les suivants dans l'ordre
    const start = Math.floor(random() * page.groups.length);
    return { ...page, order: page.groups.map((_, i) => (start + i) % page.groups.length) };
  }
  return null;
}
