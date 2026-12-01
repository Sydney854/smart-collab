"use server";

import { type SetupInput, DOMAINS, setupSchema } from "./schema";
import { authConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/**
 * Assistant de première configuration (lot 1, étape 5 ; maquette validée le 01/12/2026).
 * « Terminer » appelle la base en une seule opération (tout ou rien) ; l'entreprise est celle de la connexion,
 * jamais lue dans le formulaire (SEC-MO-03). La base refait toutes les vérifications.
 */

export type SetupLink = { email: string; fullName: string | null; role: string; token: string };
export type SetupResult = { ok: true; invitations: SetupLink[] } | { ok: false; error: "invalid" | "forbidden" | "configured" | "failed" };

export async function completeSetup(input: SetupInput): Promise<SetupResult> {
  const parsed = setupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  if (!authConfigured) return { ok: false, error: "failed" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("complete_setup", { p: parsed.data });
  if (error) {
    if (error.code === "42501") return { ok: false, error: "forbidden" };
    if (error.message.includes("déjà configurée")) return { ok: false, error: "configured" };
    if (error.code === "23514") return { ok: false, error: "invalid" };
    return { ok: false, error: "failed" };
  }
  const links = ((data as { invitations?: { email: string; full_name: string | null; role: string; token: string }[] } | null)?.invitations ?? []).map(
    (l) => ({ email: l.email, fullName: l.full_name, role: l.role, token: l.token }),
  );
  return { ok: true, invitations: links };
}

/** Rôles préréglés d'un métier (étape 4) */
export async function rolesFor(domain: string): Promise<{ code: string; name: { fr: string; en: string } }[]> {
  if (!authConfigured || !(DOMAINS as readonly string[]).includes(domain)) return [];
  const supabase = await createClient();
  const { data } = await supabase.rpc("role_presets_for", { p_domain: domain });
  return ((data as { code: string; name: { fr: string; en: string } }[] | null) ?? []).map((r) => ({ code: r.code, name: r.name }));
}
