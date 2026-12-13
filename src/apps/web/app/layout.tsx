import "@fontsource-variable/inter";
// Polices proposées dans Paramètres → Personnalisation → Texte : rangées dans l'application, téléchargées seulement si choisies
import "@fontsource-variable/roboto";
import "@fontsource-variable/open-sans";
import "@fontsource/lato/400.css";
import "@fontsource/lato/700.css";
import "@fontsource/lato/900.css";
import "@fontsource-variable/source-sans-3";
import "@fontsource-variable/ibm-plex-sans";
import "@fontsource-variable/nunito-sans";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/public-sans";
import "@fontsource-variable/atkinson-hyperlegible-next/wght.css";
import "./globals.css";
import type { Locale } from "@smart-collab/i18n";
import { cssVariables } from "@smart-collab/ui/tokens";
import { readAppearance } from "@smart-collab/ui/appearance";
import { contrastCss, textAttributes } from "@smart-collab/ui/text-settings";
import { eventCss } from "@smart-collab/ui/events";
import { loadEventTheme } from "@/lib/events/actions";
import { loadCompanyDefaults } from "@/lib/appearance-defaults/actions";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { readPreferences } from "@/lib/preferences";
import { Providers } from "./providers";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("title"), description: t("description") };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = (await getLocale()) as Locale;
  const store = await cookies();
  const { mode } = readPreferences((name) => store.get(name)?.value);
  // Réglages d'apparence (Paramètres → Apparence) : style, taille, présentation de l'assistant
  // Sans choix de la personne : le choix par défaut de l'entreprise (clic droit, 07/12/2026), sinon la valeur d'origine
  const defaults = await loadCompanyDefaults();
  const appearance = readAppearance((name) => store.get(name)?.value, defaults);
  // Couleur principale = couleur de sélection (fusion du 08/12/2026)
  const accent = appearance.selection;
  // Couleurs et icônes des événements : réglage de l'entreprise (valeurs d'origine sans connexion)
  const events = await loadEventTheme();

  return (
    <html lang={locale} data-theme={mode} data-selection={appearance.selection} data-page-width={appearance.pageWidth} {...textAttributes(appearance)} suppressHydrationWarning>
      <head>
        {/* Variables CSS des jetons : rendues côté serveur, donc aucun « flash » de thème */}
        <style id="sc-tokens" dangerouslySetInnerHTML={{ __html: cssVariables(accent) }} />
        {/* Contraste choisi et couleurs de texte ajustées : après les jetons, rendu côté serveur lui aussi */}
        <style id="sc-contrast" dangerouslySetInnerHTML={{ __html: contrastCss(accent, appearance.contrast, appearance.contrastAuto === "on") }} />
        <style id="sc-events" dangerouslySetInnerHTML={{ __html: eventCss(events, appearance.contrast, appearance.contrastAuto === "on") }} />
      </head>
      <body>
        <NextIntlClientProvider>
          <Providers initialMode={mode} initialAppearance={appearance} initialEvents={events} initialDefaults={defaults}>
            {children}
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
