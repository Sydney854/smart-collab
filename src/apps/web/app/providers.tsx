"use client";

import { APPEARANCE_COOKIES, type Appearance, AppearanceContext, type CompanyDefaultKey, type CompanyDefaults, CompanyDefaultsContext, EventGlyph, EVENTS, type EventTheme, EventThemeContext, ScThemeContext, contrastCss, eventCss, eventIcon, textAttributes } from "@smart-collab/ui";
import { Toaster } from "@smart-collab/ui/components/ui/sonner";
import { TooltipProvider } from "@smart-collab/ui/components/ui/tooltip";
import { type AccentPreset, type ThemeMode, cssVariables } from "@smart-collab/ui/tokens";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { saveCompanyDefault } from "@/lib/appearance-defaults/actions";
import { THEME_COOKIE, writeCookie } from "@/lib/preferences";

export function Providers({
  initialMode,
  initialAppearance,
  initialEvents,
  initialDefaults,
  children,
}: {
  initialMode: ThemeMode;
  initialAppearance: Appearance;
  initialEvents: EventTheme;
  initialDefaults: CompanyDefaults;
  children: ReactNode;
}) {
  const [mode, setModeState] = useState(initialMode);
  const [appearance, setAppearance] = useState(initialAppearance);
  const [events, setEvents] = useState(initialEvents);
  const eventsValue = useMemo(() => ({ ...events, set: setEvents }), [events]);
  // Choix par défaut de l'entreprise (clic droit sur une carte de choix, 07/12/2026)
  const [defaults, setDefaults] = useState(initialDefaults);
  const defaultsValue = useMemo(
    () => ({
      defaults,
      set: async (key: CompanyDefaultKey, value: string | null) => {
        const r = await saveCompanyDefault(key, value);
        if (r.ok && r.defaults) setDefaults(r.defaults);
        return r.ok;
      },
    }),
    [defaults],
  );
  const appearanceValue = useMemo(
    () => ({
      ...appearance,
      set: <K extends keyof Appearance>(key: K, value: Appearance[K]) => {
        setAppearance((a) => ({ ...a, [key]: value }));
        writeCookie(APPEARANCE_COOKIES[key], value);
      },
    }),
    [appearance],
  );

  // Couleur principale = couleur de sélection (fusion du 08/12/2026, vert par défaut) : appliquée tout de suite partout
  const { selection } = appearance;
  const accent: AccentPreset = selection;
  useEffect(() => {
    document.documentElement.dataset.selection = selection;
    const style = document.getElementById("sc-tokens");
    if (style) style.textContent = cssVariables(selection);
  }, [selection]);
  // Largeur des écrans (13/12/2026) : appliquée tout de suite
  const { pageWidth } = appearance;
  useEffect(() => {
    document.documentElement.dataset.pageWidth = pageWidth;
  }, [pageWidth]);
  // Texte (taille, épaisseur, police, contraste) : appliqué tout de suite à toute l'application
  const { textSize, textWeight, font, contrast, contrastAuto } = appearance;
  useEffect(() => {
    const root = document.documentElement;
    for (const [name, value] of Object.entries(textAttributes({ textSize, textWeight, font, contrast, contrastAuto }))) root.setAttribute(name, value);
    const style = document.getElementById("sc-contrast");
    if (style) style.textContent = contrastCss(accent, contrast, contrastAuto === "on");
    const ev = document.getElementById("sc-events");
    if (ev) ev.textContent = eventCss(events, contrast, contrastAuto === "on");
  }, [textSize, textWeight, font, contrast, contrastAuto, accent, events]);
  // Messages éphémères : icônes des événements de l'entreprise (succès, échec, alerte, information)
  const toastIcon = (key: keyof typeof EVENTS) => <EventGlyph role={EVENTS[key][1]} icon={eventIcon(events, key)} iconStyle={events.iconStyle} className="size-5" />;

  // Signal « page prête » (interface active) utilisé par les tests d'écran
  useEffect(() => {
    document.documentElement.dataset.ready = "true";
  }, []);

  const themeValue = useMemo(
    () => ({
      mode,
      accent,
      setMode: (next: ThemeMode) => {
        setModeState(next);
        document.documentElement.dataset.theme = next;
        writeCookie(THEME_COOKIE, next);
      },
      // Le menu « Couleur » du profil change la même couleur que Personnalisation → Couleur principale
      setAccent: (next: AccentPreset) => appearanceValue.set("selection", next),
    }),
    [mode, accent, appearanceValue],
  );

  return (
    <ScThemeContext.Provider value={themeValue}>
      <AppearanceContext.Provider value={appearanceValue}>
      <CompanyDefaultsContext.Provider value={defaultsValue}>
      <EventThemeContext.Provider value={eventsValue}>
      <TooltipProvider>
        {children}
        <Toaster
          position="bottom-right"
          richColors={false}
          icons={{ success: toastIcon("succes"), error: toastIcon("echec"), warning: toastIcon("alerte"), info: toastIcon("evenement") }}
        />
      </TooltipProvider>
      </EventThemeContext.Provider>
      </CompanyDefaultsContext.Provider>
      </AppearanceContext.Provider>
    </ScThemeContext.Provider>
  );
}
