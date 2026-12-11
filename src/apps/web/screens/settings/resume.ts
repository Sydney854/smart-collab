/**
 * Page et rubrique de Paramètres à rouvrir après un changement d'affichage (Liste ↔ Mosaïque) fait depuis
 * Personnalisation : ce changement reconstruit les écrans, la personne retrouve sa place (07/12/2026).
 * Mémoire du seul onglet, lue une fois puis effacée.
 */
let pending: { page: string; section: string } | null = null;

export function rememberSettingsPlace(page: string, section: string) {
  pending = { page, section };
}
export function resumeSettingsPage(): string | null {
  return pending?.page ?? null;
}
export function takeSettingsSection(): string | null {
  const section = pending?.section ?? null;
  pending = null;
  return section;
}
