"use client";

import { PackageIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { LocaleToggle } from "@/components/HeaderControls";
import type { LoginShowcase as LoginShowcaseConfig } from "@/lib/login-page/config";
import { LoginShowcase } from "./LoginShowcase";

/**
 * Disposition commune des écrans publics (fiche core.login) : panneau bleu marine à gauche (≥ 1 024 px),
 * formulaire à droite, choix FR / EN en haut à droite. Couleurs : jetons uniquement.
 */
const APP_VERSION = "1.0";

export function AuthLayout({
  title,
  subtitle,
  company,
  showcase,
  children,
}: { title: string; subtitle?: string; company?: string; showcase?: LoginShowcaseConfig | null; children: ReactNode }) {
  const t = useTranslations("auth");
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="hidden lg:block" aria-hidden>
        <LoginPanel showcase={showcase} company={company} />
      </aside>
      <main className="flex flex-col px-4 py-6 sm:px-10">
        <div className="flex justify-end">
          <LocaleToggle />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 py-8">
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              <PackageIcon className="size-4" />
            </span>
            <span className="font-semibold">Smart Collab</span>
          </div>
          <header>
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-1 text-muted-foreground">{subtitle}</p>}
          </header>
          {children}
        </div>
        <p className="text-center text-xs text-muted-foreground">{t("version", { version: APP_VERSION })}</p>
      </main>
    </div>
  );
}

/**
 * Panneau de gauche : celui choisi par l'entreprise (Images ou Modules, décision du 10/12/2026), sinon le panneau actuel.
 * Aussi utilisé pour l'aperçu dans Paramètres → Personnalisation → Page de connexion.
 */
export function LoginPanel({ showcase, company, still }: { showcase?: LoginShowcaseConfig | null; company?: string; still?: boolean }) {
  const t = useTranslations("auth");
  if (showcase) return <LoginShowcase showcase={showcase} company={company} still={still} />;
  return (
    <div className="flex h-full flex-col justify-between bg-linear-to-b from-sidebar to-nav-2 p-10 text-sidebar-foreground" data-testid="login-panel-current">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
          <PackageIcon className="size-5" />
        </span>
        <span className="text-lg font-semibold">Smart Collab</span>
      </div>
      <div>
        {company && <p className="mb-2 text-2xl font-semibold">{company}</p>}
        <p className="max-w-sm text-sidebar-foreground/80">{t("brandTagline")}</p>
      </div>
      <span />
    </div>
  );
}

/** Message d'erreur annoncé aux lecteurs d'écran */
export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" data-testid="form-error" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {message}
    </p>
  );
}
