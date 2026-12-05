import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

/** Un réglage de Personnalisation : titre, à qui il s'applique (moi / l'entreprise ; rien pour un simple rappel), aide, choix */
export function Setting({ id, title, hint, scope = "me", children, testId }: { id: string; title: string; hint: string; scope?: "me" | "company" | "none"; children: ReactNode; testId: string }) {
  const t = useTranslations("settings.personalization");
  return (
    <section aria-labelledby={id} data-testid={testId} className="flex flex-col gap-3">
      <div>
        <h3 id={id} className="flex flex-wrap items-center gap-2 font-semibold">
          {title}
          {scope !== "none" && (
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${scope === "company" ? "bg-primary/15 text-gold-strong" : "bg-muted text-muted-foreground"}`} data-scope={scope}>
              {scope === "company" ? t("forCompany") : t("forMe")}
            </span>
          )}
        </h3>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {children}
    </section>
  );
}
