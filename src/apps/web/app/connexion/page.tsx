import { getTranslations } from "next-intl/server";
import { LoginPage } from "@/components/auth/pages";
import { loadLoginShowcase } from "@/lib/login-page/server";
import { safeNext } from "@/lib/supabase/config";

export async function generateMetadata() {
  const t = await getTranslations("auth");
  return { title: `${t("signInTitle")} · Smart Collab` };
}

/** Écran de connexion (fiche core.login) */
export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string; modifie?: string }> }) {
  const { suite, modifie } = await searchParams;
  // Panneau de gauche de la dernière entreprise connectée sur cet appareil (10/12/2026)
  const { showcase, company } = await loadLoginShowcase();
  return <LoginPage next={safeNext(suite)} changed={modifie === "1"} showcase={showcase} company={company} />;
}
