import "server-only";
import { cookies } from "next/headers";
import { authConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { loadCompanyDefaults } from "@/lib/appearance-defaults/actions";
import { type LoginShowcase, loginIcons, normalizeLoginPage, prepareShowcase } from "./config";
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
    const icons = loginIcons(await loadCompanyDefaults());
    try {
      const showcase = prepareShowcase(normalizeLoginPage(raw ? JSON.parse(raw) : null));
      return { showcase: showcase && { ...showcase, icons } };
    } catch {
      return { showcase: null };
    }
  }
  const tenant = store.get(LOGIN_TENANT_COOKIE)?.value;
  if (!tenant || !UUID.test(tenant)) return { showcase: null };
  const supabase = await createClient();
  // Réglage du panneau + nom de l'entreprise (fiche core.login : « nom si connu ») et ses choix d'icônes par défaut
  const [page, brand] = await Promise.all([supabase.rpc("login_page", { p_tenant: tenant }), supabase.rpc("login_brand", { p_tenant: tenant })]);
  const b = (brand.data ?? null) as { company?: unknown; iconStyle?: unknown; iconPalette?: unknown } | null;
  const company = typeof b?.company === "string" && b.company.trim() ? b.company.trim().slice(0, 120) : undefined;
  const showcase = page.error ? null : prepareShowcase(normalizeLoginPage(page.data));
  return { showcase: showcase && { ...showcase, icons: loginIcons(b) }, company };
}
