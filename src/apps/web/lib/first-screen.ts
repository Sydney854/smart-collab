/**
 * Première fenêtre après la connexion (étape 6, décision A2 du 02/12/2026).
 * Ordre : choix fait pour la personne → choix de ses profils → dernier écran ouvert (sur cet appareil) → Tableau de bord.
 * Un écran retiré ou interdit est sauté ; on le signale une fois (« … n'est pas disponible : … s'ouvre à la place »).
 */

/** Dernier écran ouvert, retenu sur l'appareil pour une personne et une entreprise (« portée|écran ») */
export const LAST_SCREEN_COOKIE = "sc-last-screen";

export type FirstScreenChoices = { person: string | null; roles: string[] };

export function lastScreenFor(cookie: string | undefined, scope: string): string | null {
  if (!cookie) return null;
  const i = cookie.lastIndexOf("|");
  return i > 0 && cookie.slice(0, i) === scope ? cookie.slice(i + 1) || null : null;
}

export function pickFirstScreen(
  choices: FirstScreenChoices,
  last: string | null,
  available: string[],
  fallback = "dashboard",
): { key: string; skipped: string | null; byDefault: boolean } {
  let skipped: string | null = null;
  // Les choix réglés (personne, profils) sont signalés s'ils ne sont pas disponibles ; le dernier écran, non
  for (const key of [choices.person, ...choices.roles]) {
    if (!key) continue;
    if (available.includes(key)) return { key, skipped, byDefault: false };
    skipped ??= key;
  }
  if (last && available.includes(last)) return { key: last, skipped, byDefault: false };
  // Rien de réglé ni d'ouvert avant : Tableau de bord (en Mosaïque, le bureau des tuiles reste l'accueil)
  return { key: available.includes(fallback) ? fallback : (available[0] ?? fallback), skipped, byDefault: true };
}
