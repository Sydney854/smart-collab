/** Rubriques de Paramètres → Personnalisation, dans l'ordre validé (décision du 05/12/2026 ; Texte ajouté le 06/12/2026,
 * Couleur de sélection le 08/12/2026, Page de connexion le 10/12/2026, Présentation du catalogue le 12/12/2026, Segments clients le 19/12/2026) */
export const SECTIONS = ["icons", "text", "selection", "eventColors", "eventIcons", "bars", "windows", "period", "wizard", "email", "loginPage", "catalog", "segments"] as const;
export type Section = (typeof SECTIONS)[number];

/** Réglages de l'entreprise : Assistant et E-mails (décision P1 du 05/12/2026), couleurs et icônes des événements (06/12/2026) */
const COMPANY: readonly Section[] = ["eventColors", "eventIcons", "wizard", "email", "loginPage", "catalog", "segments"];
/** Rubriques visibles : celles de l'entreprise réservées à core.settings.manage */
export const visibleSections = (can: (p: string) => boolean): Section[] => SECTIONS.filter((s) => !COMPANY.includes(s) || can("core.settings.manage"));
