import "server-only";
import { cookies } from "next/headers";
import { authConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { type LoginShowcase, normalizeLoginPage, prepareShowcase } from "./config";
import { DEMO_LOGIN_COOKIE, LOGIN_TENANT_COOKIE } from "./demo";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Panneau de gauche de la page de connexion : celui de la dernière entreprise connectée sur cet appareil.
 * Appareil inconnu, entreprise suspendue ou réglage « Actuel » : showcase null (panneau actuel).
 */
export async function loadLoginShowcase(): Promise<{ showcase: LoginShowcase | null; company?: string }> {
  const store = await cookies();
  if (!authConfigured) {
    const raw = store.get(DEMO_LOGIN_COOKIE)?.value;
    try {
      return { showcase: prepareShowcase(normalizeLoginPage(raw ? JSON.parse(raw) : null)) };
    } catch {
      return { showcase: null };
    }
  }
  const tenant = store.get(LOGIN_TENANT_COOKIE)?.value;
  if (!tenant || !UUID.test(tenant)) return { showcase: null };
  const supabase = await createClient();
  // Réglage du panneau + nom de l'entreprise (fiche core.login : « nom de l'entreprise cliente si connu »)
  const [page, name] = await Promise.all([supabase.rpc("login_page", { p_tenant: tenant }), supabase.rpc("login_company", { p_tenant: tenant })]);
  const company = typeof name.data === "string" && name.data.trim() ? name.data.trim().slice(0, 120) : undefined;
  return { showcase: page.error ? null : prepareShowcase(normalizeLoginPage(page.data)), company };
}
