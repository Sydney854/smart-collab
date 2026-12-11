"use client";

import { useTranslations } from "next-intl";
import { passwordStrength } from "@/lib/password-strength";

const BAR = ["bg-red", "bg-red", "bg-amber", "bg-green", "bg-green"];
const TEXT = ["text-destructive", "text-destructive", "text-amber-strong", "text-green-strong", "text-green-strong"];

/** Jauge de solidité du mot de passe (décision R2 du 05/12/2026), commune à Nouveau mot de passe et Invitation */
export function PasswordStrength({ password }: { password: string }) {
  const t = useTranslations("auth.strength");
  const score = passwordStrength(password);
  return (
    <div className="flex flex-col gap-1" data-testid="password-strength" data-score={password ? score : ""}>
      <div className="grid grid-cols-4 gap-1" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-1.5 rounded-full ${password && score >= i ? BAR[score] : "bg-muted"}`} />
        ))}
      </div>
      <p className="flex flex-wrap justify-between gap-x-2 text-xs" aria-live="polite">
        <span className={password ? `font-medium ${TEXT[score]}` : "text-muted-foreground"}>
          {password ? t("value", { level: t(String(score)) }) : t("label")}
        </span>
        {password && score < 3 && <span className="text-muted-foreground">{t("tip")}</span>}
      </p>
    </div>
  );
}
