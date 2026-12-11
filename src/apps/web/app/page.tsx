import { companyDefault } from "@smart-collab/ui/appearance";
import { type LayoutMode, isLayoutMode } from "@smart-collab/ui/workspace";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Workspace } from "@/components/Workspace";
import { LAST_SCREEN_COOKIE, lastScreenFor } from "@/lib/first-screen";
import { loadCompanyDefaults } from "@/lib/appearance-defaults/actions";
import { demoInstalled, demoPermissions, demoProfile } from "@/lib/apps/demo-store";
import { LAYOUT_COOKIE } from "@/lib/preferences";
import { authConfigured, demoWithoutAuth } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/** Personne et entreprise connectées (lues dans la base, sécurité par ligne appliquée) ; null en démonstration sans connexion */
async function currentAccount() {
  if (!authConfigured) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { sub?: string; tenant_id?: string } | undefined;
  if (!claims?.sub || !claims.tenant_id) return null;
  const [{ data: me }, { data: company }] = await Promise.all([
    supabase.from("users").select("full_name, email").eq("id", claims.sub).maybeSingle(),
    supabase.from("tenants").select("legal_name, business_domain, configured_at, created_at").eq("id", claims.tenant_id).maybeSingle(),
  ]);
  const [{ data: perms }, { data: installs }, { count: companies }, { data: firsts }] = await Promise.all([
    supabase.rpc("my_permissions"),
    supabase.from("app_installations").select("app_id").eq("tenant_id", claims.tenant_id).eq("status", "installed"),
    // Entreprises de la personne : « Changer d'entreprise » n'apparaît que s'il y en a plusieurs
    supabase.from("memberships").select("tenant_id", { count: "exact", head: true }).eq("user_id", claims.sub).eq("is_active", true),
    // Première fenêtre (étape 6) : choix fait pour la personne, puis ceux de ses profils
    supabase.rpc("my_first_screens").maybeSingle(),
  ]);
  const first = firsts as { person: string | null; roles: string[] | null } | null;
  return {
    permissions: (perms as string[] | null) ?? [],
    installedApps: (installs ?? []).map((i) => i.app_id as string),
    name: me?.full_name ?? me?.email ?? "",
    email: me?.email ?? "",
    company: company?.legal_name ?? "",
    domain: company?.business_domain ?? "",
    companies: companies ?? 1,
    // Entreprise créée par Smart Collab mais pas encore configurée : l'assistant s'ouvre (étape 5)
    configured: Boolean(company?.configured_at),
    // Configurée par l'assistant (et non entreprise de démonstration créée déjà configurée) : accueil simple
    simpleHome: Boolean(company?.configured_at && company.configured_at !== company.created_at),
    // Portée du stockage de l'appareil (identifiants techniques, pas de nom ni d'e-mail)
    scope: `${claims.sub}:${claims.tenant_id}`,
    firstScreens: { person: first?.person ?? null, roles: first?.roles ?? [] },
  };
}

/** Page unique de l'application : le cadre affiche les écrans en mode Liste ou Mosaïque. */
export default async function HomePage({ searchParams }: { searchParams: Promise<{ ecran?: string }> }) {
  const store = await cookies();
  const { ecran } = await searchParams;
  const layout = store.get(LAYOUT_COOKIE)?.value;
  const account = await currentAccount();
  if (account && !account.configured) redirect("/configuration");
  // Sans choix de la personne : Liste ou Mosaïque selon le choix par défaut de l'entreprise (Mosaïque à l'origine)
  const companyLayout = companyDefault(await loadCompanyDefaults(), "layoutMode") as LayoutMode;
  // Profil de démonstration (admin ou caissier de la boutique fictive) : droits et applications simulés, jamais en production
  const profile = account ? null : await demoProfile();
  const demoAll = demoWithoutAuth ? "all" : [];
  return (
    <Workspace
      account={account}
      // Démonstration sans connexion : tous les écrans ; sinon les droits lus dans la base
      permissions={account ? account.permissions : profile ? demoPermissions(profile) : demoAll}
      installedApps={account ? account.installedApps : profile ? await demoInstalled() : demoAll}
      initialMode={isLayoutMode(layout) ? layout : companyLayout}
      initialScreen={ecran}
      // Sans écran dans l'adresse : première fenêtre de la personne (étape 6), sinon son dernier écran sur cet appareil
      firstScreens={ecran ? undefined : (account?.firstScreens ?? { person: null, roles: [] })}
      lastScreen={lastScreenFor(store.get(LAST_SCREEN_COOKIE)?.value, account?.scope ?? "demo")}
      // Menu latéral ouvert ou réduit : mémorisé par shadcn/ui dans le cookie « sidebar_state »
      sidebarOpen={store.get("sidebar_state")?.value !== "false"}
    />
  );
}
