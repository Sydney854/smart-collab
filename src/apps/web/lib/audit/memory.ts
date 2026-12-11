import type { AuditData } from "./types";

/**
 * Dernier journal d'audit chargé (rapidité, 08/12/2026) : réaffiché à la réouverture pour la même session et la même
 * période, puis mis à jour. Effacé à la déconnexion (contrôle de sécurité du 08/12/2026).
 */
export const auditMemory: { last: { key: string; owner: unknown; data: AuditData } | null } = { last: null };

export function clearAuditMemory() {
  auditMemory.last = null;
}
