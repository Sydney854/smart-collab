import { type ThemeMode, isThemeMode } from "@smart-collab/ui/tokens";

export const THEME_COOKIE = "sc-theme";

/** Lit le thème enregistré (clair par défaut). La couleur principale est un réglage de Personnalisation (fusion du 08/12/2026). */
export function readPreferences(get: (name: string) => string | undefined): { mode: ThemeMode } {
  const mode = get(THEME_COOKIE);
  return { mode: isThemeMode(mode) ? mode : "light" };
}

/** Enregistre une préférence dans un cookie valable un an (côté navigateur). */
export function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
}

/** Mode d'affichage du menu principal (Liste ou Mosaïque), retenu par utilisateur dans ce navigateur. */
export const LAYOUT_COOKIE = "sc-layout";
