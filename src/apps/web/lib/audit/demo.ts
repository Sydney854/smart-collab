import type { AuditAccess, AuditAction, AuditData } from "./types";

/**
 * Journal fictif de la démonstration sans connexion (aucune donnée réelle, aucune donnée de RUTHY'S).
 * Les dates sont calculées à partir de maintenant pour que la démonstration reste vivante.
 */
const AWA = "d0000000-0000-4000-8000-00000000a001";
const KOFFI = "d0000000-0000-4000-8000-00000000a002";
const MARIAM = "d0000000-0000-4000-8000-00000000a003";
const CASHIER = "d0000000-0000-4000-8000-00000000b001";
const STOREKEEPER = "d0000000-0000-4000-8000-00000000b002";
const INVITE = "d0000000-0000-4000-8000-00000000c001";
const ADMIN = "d0000000-0000-4000-8000-00000000b000";

export function demoAuditData(from: Date, to: Date): AuditData {
  const now = Date.now();
  // Les actions « du jour » (6 h 01 au plus) restent dans la journée en cours, même juste après minuit : leurs écarts sont
  // alors resserrés dans le temps écoulé depuis minuit, dans le même ordre
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  const todayScale = Math.min(1, (now - midnight.getTime()) / (361 * 60000));
  const ago = (d: number, h: number, m: number) => new Date(now - (d * 24 * 60 + (h * 60 + m) * (d === 0 ? todayScale : 1)) * 60000).toISOString();
  const act = (id: number, at: string, userId: string | null, action: string, entity: string, entityId: string, extra: Partial<AuditAction> = {}): AuditAction => ({
    id: `demo-a${id}`,
    at,
    userId,
    appId: "core",
    action,
    entity,
    entityId,
    oldValue: null,
    newValue: null,
    reason: null,
    severity: "info",
    actorRoles: userId ? [{ fr: "Administrateur", en: "Administrator" }] : null,
    ...extra,
  });
  const acc = (id: number, at: string, userId: string, email: string, event: AuditAccess["event"], ip: string, userAgent: string, reason: AuditAccess["reason"] = null): AuditAccess => ({ id: `demo-c${id}`, at, userId, email, event, ip, userAgent, reason, lock: event === "locked" ? { max: 5, minutes: 15 } : null });
  const actions: AuditAction[] = [
    act(1, ago(0, 0, 12), AWA, "install", "app", "crm", { newValue: { requested: "crm" } }),
    act(2, ago(0, 0, 12), null, "install", "bridge", "pos_crm"),
    act(3, ago(0, 1, 40), AWA, "update", "role_permission", CASHIER, { newValue: { permission: "core.apps.view", granted: true } }),
    act(4, ago(0, 3, 5), KOFFI, "create", "invitation", INVITE, { newValue: { email: "seydou.traore@demo.test", role_id: STOREKEEPER } }),
    act(5, ago(1, 2, 0), AWA, "update", "member_roles", MARIAM, { oldValue: [STOREKEEPER], newValue: [CASHIER] }),
    act(6, ago(1, 5, 30), AWA, "uninstall", "app", "transfers", { reason: "Un seul site pour l'instant" }),
    act(7, ago(3, 0, 45), KOFFI, "update", "field_mask", CASHIER, { newValue: { entity: "products", field: "purchase_price", masked: true }, actorRoles: [{ fr: "Gérant", en: "Manager" }] }),
    act(8, ago(5, 4, 0), AWA, "create", "role", STOREKEEPER, { newValue: { fr: "Magasinier", en: "Storekeeper" } }),
    act(9, ago(12, 2, 0), AWA, "install", "app", "pos", { newValue: { requested: "pos" } }),
  ];
  const access: AuditAccess[] = [
    acc(1, ago(0, 0, 25), AWA, "awa.kone@demo.test", "login", "203.0.113.4", "Chrome · Windows"),
    acc(2, ago(0, 2, 10), MARIAM, "mariam.diallo@demo.test", "login_failed", "198.51.100.19", "Safari · iPhone", "password"),
    acc(3, ago(0, 2, 9), MARIAM, "mariam.diallo@demo.test", "login_failed", "198.51.100.19", "Safari · iPhone", "password"),
    acc(4, ago(0, 2, 7), MARIAM, "mariam.diallo@demo.test", "login", "198.51.100.19", "Safari · iPhone"),
    acc(5, ago(0, 6, 0), KOFFI, "koffi.yao@demo.test", "logout", "203.0.113.9", "Edge · Windows"),
    acc(6, ago(1, 1, 0), KOFFI, "koffi.yao@demo.test", "login", "203.0.113.9", "Edge · Windows"),
    acc(7, ago(4, 3, 0), MARIAM, "mariam.diallo@demo.test", "locked", "192.0.2.200", "Chrome · Android", "lockout"),
  ];
  const inside = (at: string) => {
    const d = new Date(at);
    return d >= from && d <= to;
  };
  return {
    demo: true,
    actions: actions.filter((a) => inside(a.at)),
    access: access.filter((a) => inside(a.at)),
    names: {
      [AWA]: "Awa Koné",
      [KOFFI]: "Koffi Yao",
      [MARIAM]: "Mariam Diallo",
      [CASHIER]: { fr: "Caissier", en: "Cashier" },
      [STOREKEEPER]: { fr: "Magasinier", en: "Storekeeper" },
      [INVITE]: "Seydou Traoré · seydou.traore@demo.test",
      crm: { fr: "CRM & Clients", en: "CRM & Customers" },
      pos: { fr: "Point de vente", en: "Point of sale" },
      transfers: { fr: "Transferts & Sites", en: "Transfers & Sites" },
      "core.apps.view": { fr: "Voir les applications", en: "View applications" },
      "products.purchase_price": { fr: "Prix d'achat", en: "Purchase price" },
      [ADMIN]: { fr: "Administrateur", en: "Administrator" },
    },
    truncated: false,
    company: "Boutique Démo Cocody",
    roles: { [AWA]: [ADMIN], [KOFFI]: [ADMIN], [MARIAM]: [CASHIER] },
    adminOnly: true,
  };
}
