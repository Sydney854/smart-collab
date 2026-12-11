"use server";

import { COMPANY_DEFAULT_KEYS, type CompanyDefaults, isCompanyDefaultValue, normalizeCompanyDefaults } from "@smart-collab/ui/appearance";
import { cookies } from "next/headers";
import { z } from "zod";
import { authConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { demoPermissions, demoProfile } from "@/lib/apps/demo-store";

/** Démonstration sans connexion : les choix par défaut sont gardés dans le navigateur (aucune base) */
const DEMO_COOKIE = "sc-demo-defaults";

/**
 * Choix par défaut de l'entreprise pour la Personnalisation (clic droit « Définir comme choix par défaut », 07/12/2026).
 * Lecture pour toute personne de l'entreprise ; écriture au nom de la personne connectée : la base vérifie le droit
 * core.settings.manage, garde chaque version et inscrit le changement au journal d'audit.
 */
export async function loadCompanyDefaults(): Promise<CompanyDefaults> {
  if (!authConfigured) {
    const raw = (await cookies()).get(DEMO_COOKIE)?.value;
    try {
      return normalizeCompanyDefaults(raw ? JSON.parse(raw) : null);
    } catch {
      return {};
    }
  }
  const supabase = await createClient();
  const { data } = await supabase.rpc("appearance_defaults");
  return normalizeCompanyDefaults(data);
}

/** `value` null : retour à la valeur d'origine de l'application pour ce réglage. Valeur inconnue : refus. */
const input = z
  .object({ key: z.enum(COMPANY_DEFAULT_KEYS), value: z.string().nullable() })
  .strict()
  .refine(({ key, value }) => value === null || isCompanyDefaultValue(key, value));

export async function saveCompanyDefault(rawKey: unknown, rawValue: unknown): Promise<{ ok: boolean; defaults?: CompanyDefaults }> {
  const parsed = input.safeParse({ key: rawKey, value: rawValue });
  if (!parsed.success) return { ok: false };
  const { key, value } = parsed.data;
  if (!authConfigured) {
    // Profil de démonstration (lot 2, étape 0) : même droit que la base (core.settings.manage)
    const profile = await demoProfile();
    if (profile && !demoPermissions(profile).includes("core.settings.manage")) return { ok: false };
    const store = await cookies();
    const current = await loadCompanyDefaults();
    const next: CompanyDefaults = { ...current };
    if (value === null) delete next[key];
    else next[key] = value;
    store.set(DEMO_COOKIE, JSON.stringify(next), { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    return { ok: true, defaults: next };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_appearance_default", { p_key: key, p_value: value });
  return error ? { ok: false } : { ok: true, defaults: normalizeCompanyDefaults(data) };
}
