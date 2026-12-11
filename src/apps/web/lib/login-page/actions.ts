"use server";

import { cookies } from "next/headers";
import { authConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_LOGIN_PAGE, LOGIN_BUCKET, type LoginPageConfig, LoginPageSchema, normalizeLoginPage } from "./config";
import { DEMO_LOGIN_COOKIE } from "./demo";

/**
 * Paramètres → Personnalisation → Page de connexion (décision du 10/12/2026). Lecture et écriture au nom de la personne
 * connectée : la base vérifie le droit core.settings.manage, garde chaque version et inscrit le changement au journal d'audit.
 * Démonstration sans connexion : choix gardé dans un cookie du navigateur (images impossibles : aucun stockage).
 */
export async function loadLoginPageSettings(): Promise<{ page: LoginPageConfig; demo: boolean; tenant?: string }> {
  if (!authConfigured) {
    const raw = (await cookies()).get(DEMO_LOGIN_COOKIE)?.value;
    try {
      return { page: normalizeLoginPage(raw ? JSON.parse(raw) : null), demo: true };
    } catch {
      return { page: DEFAULT_LOGIN_PAGE, demo: true };
    }
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const tenant = (data?.claims as { tenant_id?: string } | undefined)?.tenant_id;
  if (!tenant) return { page: DEFAULT_LOGIN_PAGE, demo: false };
  const { data: page } = await supabase.rpc("login_page", { p_tenant: tenant });
  return { page: normalizeLoginPage(page), demo: false, tenant };
}

export async function saveLoginPage(input: unknown): Promise<{ ok: boolean; demo?: boolean; page?: LoginPageConfig }> {
  const parsed = LoginPageSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const page = parsed.data;
  if (!authConfigured) {
    if (page.images.length) return { ok: false };
    (await cookies()).set(DEMO_LOGIN_COOKIE, JSON.stringify(page), { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    return { ok: true, demo: true, page };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_login_page", { p_page: page });
  if (error) return { ok: false };
  const saved = normalizeLoginPage(data);
  // Ménage : les images retirées (ou déposées sans être enregistrées) quittent le stockage de l'entreprise.
  // Les règles du stockage limitent la liste et le retrait au dossier de l'entreprise et à l'administrateur.
  const { data: claims } = await supabase.auth.getClaims();
  const tenant = (claims?.claims as { tenant_id?: string } | undefined)?.tenant_id;
  if (tenant) {
    const { data: files } = await supabase.storage.from(LOGIN_BUCKET).list(tenant, { limit: 100 });
    const keep = new Set(saved.images);
    const stale = (files ?? []).map((f) => `${tenant}/${f.name}`).filter((p) => !keep.has(p));
    if (stale.length) await supabase.storage.from(LOGIN_BUCKET).remove(stale);
  }
  return { ok: true, page: saved };
}
