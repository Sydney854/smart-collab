/** Rubriques de Paramètres → Personnalisation, dans l'ordre validé (décision du 05/12/2026 ; Texte ajouté le 06/12/2026) */
export const SECTIONS = ["icons", "text", "bars", "windows", "period", "wizard", "email"] as const;
export type Section = (typeof SECTIONS)[number];

/** Rubriques visibles : Assistant et E-mails réservés à core.settings.manage (décision P1 du 05/12/2026) */
export const visibleSections = (can: (p: string) => boolean): Section[] =>
  SECTIONS.filter((s) => (s !== "email" && s !== "wizard") || can("core.settings.manage"));
