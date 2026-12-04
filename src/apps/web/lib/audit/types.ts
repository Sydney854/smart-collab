/** Types partagés par l'écran Journal d'audit et ses actions serveur. */

export type Label = { fr: string; en: string };

export type AuditAction = {
  id: string;
  at: string;
  /** Auteur ; vide pour une action automatique de Smart Collab */
  userId: string | null;
  appId: string | null;
  action: string;
  entity: string;
  entityId: string;
  oldValue: unknown;
  newValue: unknown;
  reason: string | null;
  severity: "info" | "watch" | "important" | "urgent";
};

export type AuditAccess = {
  id: string;
  at: string;
  email: string;
  userId: string | null;
  event: "login" | "login_failed" | "logout" | "role_changed" | "locked";
  ip: string | null;
  userAgent: string | null;
  /** Motif d'un échec ou d'un blocage (vide pour les lignes écrites avant le 04/12/2026) */
  reason: "password" | "code" | "recovery" | "lockout" | null;
};

export type AuditData = {
  /** Données fictives (démonstration sans connexion) */
  demo: boolean;
  actions: AuditAction[];
  access: AuditAccess[];
  /** Noms lisibles des identifiants vus dans la période (personnes, profils, applications, droits…) */
  names: Record<string, Label | string>;
  /** Plus de 1 000 lignes sur la période : seules les plus récentes sont montrées */
  truncated: boolean;
  /** Nom de l'entreprise de la session */
  company: string;
  /** Profils de chaque personne (identifiants, noms dans names) */
  roles: Record<string, string[]>;
  /** Vrai si seul le profil Administrateur a le droit de lire le journal */
  adminOnly: boolean;
};
