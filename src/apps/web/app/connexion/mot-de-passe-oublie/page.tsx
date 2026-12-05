import { getTranslations } from "next-intl/server";
import { ForgotPasswordPage } from "@/components/auth/PasswordReset";

export async function generateMetadata() {
  const t = await getTranslations("auth");
  return { title: `${t("forgot.title")} · Smart Collab` };
}

/** Mot de passe oublié (fiche core.forgot-password) */
export default function Page() {
  return <ForgotPasswordPage />;
}
