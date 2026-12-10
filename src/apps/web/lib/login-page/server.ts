import "server-only";
import { cookies } from "next/headers";
import { authConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { type LoginShowcase, normalizeLoginPage, prepareShowcase } from "./config";
import { DEMO_LOGIN_COOKIE, LOGIN_TENANT_COOKIE } from "./demo";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Panneau de gauche de la page de connexion : celui de la dernière entreprise connectée sur cet appareil.
 * Appareil inconnu, entreprise suspendue ou réglage « Actuel » : null (panneau actuel).
 */
export async function loadLoginShowcase(): Promise<LoginShowcase | null> {
  const store = await cookies();
  if (!authConfigured) {
    const raw = store.get(DEMO_LOGIN_COOKIE)?.value;
    try {
      return prepareShowcase(normalizeLoginPage(raw ? JSON.parse(raw) : null));
    } catch {
      return null;
    }
  }
  const tenant = store.get(LOGIN_TENANT_COOKIE)?.value;
  if (!tenant || !UUID.test(tenant)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("login_page", { p_tenant: tenant });
  return error ? null : prepareShowcase(normalizeLoginPage(data));
}
