import { getTranslations } from "next-intl/server";
import { ResetPasswordPage } from "@/components/auth/PasswordReset";

export async function generateMetadata() {
  const t = await getTranslations("auth");
  return { title: `${t("reset.title")} · Smart Collab` };
}

/** Nouveau mot de passe (fiche core.reset-password) : le jeton du lien n'est vérifié qu'à l'enregistrement */
export default async function Page({ searchParams }: { searchParams: Promise<{ jeton?: string }> }) {
  const { jeton } = await searchParams;
  const token = typeof jeton === "string" && /^[A-Za-z0-9_-]{10,200}$/.test(jeton) ? jeton : "";
  return <ResetPasswordPage token={token} />;
}
