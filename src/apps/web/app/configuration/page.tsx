import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { SetupWizard, type WizardApp } from "@/components/setup/SetupWizard";
import { loadStore } from "@/lib/apps/actions";
import { rolesFor } from "@/lib/setup/actions";
import { authConfigured, demoWithoutAuth } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/**
 * Assistant de première configuration (lot 1, étape 5) : ouvert à la première connexion de l'administrateur
 * d'une entreprise créée par Smart Collab. Une entreprise déjà configurée renvoie à l'accueil.
 */
export default async function ConfigurationPage() {
  if (demoWithoutAuth) return <SetupWizard mode="demo" admin={DEMO_ADMIN} tenant={DEMO_TENANT} apps={DEMO_APPS} initialRoles={[]} />;
  if (!authConfigured) redirect("/connexion");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { sub?: string; tenant_id?: string } | undefined;
  if (!claims?.sub || !claims.tenant_id) redirect("/connexion");
  const [{ data: tenant }, { data: me }, { data: perms }] = await Promise.all([
    supabase.from("tenants").select("legal_name, country, default_locale, business_domain, plan_id, configured_at, plans(name)").eq("id", claims.tenant_id).maybeSingle(),
    supabase.from("users").select("full_name, email").eq("id", claims.sub).maybeSingle(),
    supabase.rpc("my_permissions"),
  ]);
  if (!tenant || tenant.configured_at) redirect("/");
  // Seul un administrateur (droit « Modifier les paramètres ») configure l'entreprise
  if (!((perms as string[] | null) ?? []).includes("core.settings.manage")) return <Waiting />;
  const store = await loadStore();
  const locale = await getLocale();
  const plan = (tenant.plans as unknown as { name: { fr: string; en: string } } | null)?.name;
  return (
    <SetupWizard
      mode="live"
      admin={{ name: me?.full_name ?? "", email: me?.email ?? "" }}
      tenant={{
        legalName: tenant.legal_name as string,
        country: tenant.country as string,
        locale: tenant.default_locale === "en" ? "en" : "fr",
        domain: tenant.business_domain as string,
        planName: (locale === "en" ? plan?.en : plan?.fr) ?? (tenant.plan_id as string) ?? "",
      }}
      apps={(store?.apps ?? []) as WizardApp[]}
      initialRoles={await rolesFor(tenant.business_domain as string)}
    />
  );
}

async function Waiting() {
  const t = await getTranslations("setup");
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-6">
      <div className="max-w-md rounded-2xl border bg-card p-8 text-center shadow-card" data-testid="setup-waiting">
        <h1 className="text-xl font-semibold">{t("waiting.title")}</h1>
        <p className="mt-2 text-muted-foreground">{t("waiting.text")}</p>
      </div>
    </main>
  );
}

// Démonstration sans connexion (tests d'écran) : données fictives, même catalogue que la base
const DEMO_ADMIN = { name: "Fatou Traoré", email: "admin@demo-multisites.test" };
const DEMO_TENANT = { legalName: "Réseau Démo Plateau", country: "CI", locale: "fr" as const, domain: "multisite", planName: "Business" };
const app = (id: string, fr: string, en: string, category: string, lot: number, dependsOn: string[] = [], isCore = false): WizardApp => ({
  id, name: { fr, en }, category, lot, inPlan: true, isCore, dependsOn: isCore ? [] : ["core", ...dependsOn],
});
const DEMO_APPS: WizardApp[] = [
  app("core", "Socle", "Core", "core", 1, [], true),
  app("partners", "Tiers", "Partners", "core", 2),
  app("studio", "Studio (configuration, états, tableaux de bord)", "Studio (configuration, reports, dashboards)", "core", 6),
  app("control", "Centre de contrôle", "Control centre", "core", 6),
  app("pos", "Point de vente", "Point of sale", "sales", 3, ["inventory", "finance"]),
  app("sales", "Ventes", "Sales", "sales", 5, ["partners", "inventory", "finance"]),
  app("crm", "CRM & Clients", "CRM & Customers", "sales", 5, ["partners"]),
  app("inventory", "Produits & Inventaire", "Products & Inventory", "supply", 2, ["partners"]),
  app("purchase", "Achats", "Purchasing", "supply", 4, ["partners", "inventory", "finance"]),
  app("transfers", "Transferts & Sites", "Transfers & Sites", "supply", 4, ["inventory"]),
  app("finance", "Finance", "Finance", "finance", 5),
  app("accounting", "Comptabilité SYSCOHADA", "SYSCOHADA accounting", "finance", 7, ["finance"]),
];
