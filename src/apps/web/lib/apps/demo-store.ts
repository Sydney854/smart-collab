import "server-only";

import { cookies } from "next/headers";
import { demoWithoutAuth } from "@/lib/supabase/config";

/**
 * Profils de démonstration (lot 2, étape 0 ; décision du 11/12/2026, option A).
 * Seulement en démonstration sans connexion (jamais en production : voir demoWithoutAuth) : un cookie choisit le
 * profil « admin » ou « caissier » de la boutique fictive, et l'App Store fonctionne sur une copie du registre
 * (mêmes applications, mêmes dépendances, mêmes refus que la base) gardée dans un cookie du navigateur.
 * Sans ce cookie, la démonstration reste celle du lot 0 (tous les écrans, maquette de l'App Store).
 * Ces données ne sont jamais écrites dans la base ; les vraies règles restent vérifiées par la base (tests SQL).
 */

export const DEMO_PROFILE_COOKIE = "sc-demo-profil";
export const DEMO_APPS_COOKIE = "sc-demo-apps";
export type DemoProfile = "admin" | "caissier";

type Name = { fr: string; en: string };
type DemoApp = { id: string; name: Name; category: string; lot: number; isCore: boolean; dependsOn: string[] };

/** Copie du registre (migration 20261127000900_registre_applications.sql) */
export const DEMO_APPS: DemoApp[] = [
  { id: "accounting", name: { fr: "Comptabilité SYSCOHADA", en: "SYSCOHADA accounting" }, category: "finance", lot: 7, isCore: false, dependsOn: ["core", "finance"] },
  { id: "control", name: { fr: "Centre de contrôle", en: "Control centre" }, category: "core", lot: 6, isCore: false, dependsOn: ["core"] },
  { id: "core", name: { fr: "Socle", en: "Core" }, category: "core", lot: 1, isCore: true, dependsOn: [] },
  { id: "crm", name: { fr: "CRM & Clients", en: "CRM & Customers" }, category: "sales", lot: 5, isCore: false, dependsOn: ["core", "partners"] },
  { id: "finance", name: { fr: "Finance", en: "Finance" }, category: "finance", lot: 3, isCore: false, dependsOn: ["core"] },
  { id: "inventory", name: { fr: "Produits & Inventaire", en: "Products & Inventory" }, category: "supply", lot: 2, isCore: false, dependsOn: ["core", "partners"] },
  { id: "partners", name: { fr: "Tiers", en: "Partners" }, category: "core", lot: 2, isCore: false, dependsOn: ["core"] },
  { id: "pos", name: { fr: "Point de vente", en: "Point of sale" }, category: "sales", lot: 3, isCore: false, dependsOn: ["core", "inventory", "finance"] },
  { id: "purchase", name: { fr: "Achats", en: "Purchasing" }, category: "supply", lot: 4, isCore: false, dependsOn: ["core", "partners", "inventory", "finance"] },
  { id: "sales", name: { fr: "Ventes", en: "Sales" }, category: "sales", lot: 5, isCore: false, dependsOn: ["core", "partners", "inventory", "finance"] },
  { id: "studio", name: { fr: "Studio (configuration, états, tableaux de bord)", en: "Studio (configuration, reports, dashboards)" }, category: "core", lot: 6, isCore: false, dependsOn: ["core"] },
  { id: "transfers", name: { fr: "Transferts & Sites", en: "Transfers & Sites" }, category: "supply", lot: 4, isCore: false, dependsOn: ["core", "inventory"] },
];

/** Installées dans la boutique fictive (seed/demo.sql) : Ventes et Achats restent à installer */
const BOUTIQUE_APPS = ["core", "partners", "inventory", "finance", "pos"];

/** Droits des profils préréglés de la boutique (rôles « admin » et « cashier » du métier commerce) */
const PROFILE_PERMISSIONS: Record<DemoProfile, string[]> = {
  admin: [
    "core.apps.manage",
    "core.apps.view",
    "core.audit.view",
    "core.roles.manage",
    "core.roles.view",
    "core.settings.manage",
    "core.settings.view",
    "core.users.invite",
    "core.users.manage",
    "core.users.view",
  ],
  caissier: [],
};

/** Profil de démonstration choisi, ou null (démonstration du lot 0, ou application connectée) */
export async function demoProfile(): Promise<DemoProfile | null> {
  if (!demoWithoutAuth) return null;
  const value = (await cookies()).get(DEMO_PROFILE_COOKIE)?.value;
  return value === "admin" || value === "caissier" ? value : null;
}

export function demoPermissions(profile: DemoProfile): string[] {
  return PROFILE_PERMISSIONS[profile];
}

/** Applications installées de la démonstration (cookie), le socle toujours compris */
export async function demoInstalled(): Promise<string[]> {
  const raw = (await cookies()).get(DEMO_APPS_COOKIE)?.value;
  const known = new Set(DEMO_APPS.map((a) => a.id));
  const list = raw === undefined ? BOUTIQUE_APPS : raw.split(".").filter((id) => known.has(id));
  return Array.from(new Set(["core", ...list]));
}

/** Applications retirées : « archivées » (données conservées), comme dans la base */
async function demoArchived(): Promise<string[]> {
  const raw = (await cookies()).get(`${DEMO_APPS_COOKIE}-archivees`)?.value ?? "";
  const known = new Set(DEMO_APPS.map((a) => a.id));
  return raw.split(".").filter((id) => known.has(id));
}

async function save(installed: string[], archived: string[]) {
  const store = await cookies();
  const opts = { path: "/", sameSite: "lax" as const, httpOnly: true };
  store.set(DEMO_APPS_COOKIE, installed.join("."), opts);
  store.set(`${DEMO_APPS_COOKIE}-archivees`, archived.filter((id) => !installed.includes(id)).join("."), opts);
}

/** Toutes les applications nécessaires à une application (elle comprise), dépendances d'abord */
function closure(id: string): string[] {
  const order: string[] = [];
  const visit = (x: string, path: string[]) => {
    if (order.includes(x) || path.includes(x)) return;
    for (const d of DEMO_APPS.find((a) => a.id === x)?.dependsOn ?? []) visit(d, [...path, x]);
    order.push(x);
  };
  visit(id, []);
  return order;
}

export async function demoStoreData() {
  const [installed, archived] = await Promise.all([demoInstalled(), demoArchived()]);
  return {
    apps: DEMO_APPS.map((a) => ({
      ...a,
      status: installed.includes(a.id) ? ("installed" as const) : archived.includes(a.id) ? ("archived" as const) : ("available" as const),
      // Formule « Business » de la boutique fictive : toutes les applications
      inPlan: true,
    })),
  };
}

export async function demoPreview(id: string) {
  const installed = await demoInstalled();
  return closure(id)
    .filter((x) => x !== "core")
    .map((x) => ({ id: x, name: DEMO_APPS.find((a) => a.id === x)?.name ?? { fr: x, en: x }, installed: installed.includes(x), inPlan: true }));
}

export async function demoInstall(id: string): Promise<string[]> {
  const [installed, archived] = await Promise.all([demoInstalled(), demoArchived()]);
  const added = closure(id).filter((x) => !installed.includes(x));
  await save([...installed, ...added], archived);
  return added;
}

/** Même refus que la base : socle, ou application dont une application installée dépend */
export async function demoUninstall(id: string): Promise<{ ok: true } | { ok: false; error: "core" | "dependents" | "failed"; detail?: string }> {
  const app = DEMO_APPS.find((a) => a.id === id);
  if (!app) return { ok: false, error: "failed" };
  if (app.isCore) return { ok: false, error: "core" };
  const [installed, archived] = await Promise.all([demoInstalled(), demoArchived()]);
  if (!installed.includes(id)) return { ok: false, error: "failed" };
  const blockers = DEMO_APPS.filter((a) => installed.includes(a.id) && a.dependsOn.includes(id)).map((a) => a.id);
  if (blockers.length > 0) return { ok: false, error: "dependents", detail: blockers.sort().join(", ") };
  await save(
    installed.filter((x) => x !== id),
    [...archived, id],
  );
  return { ok: true };
}
