"use client";

import { createContext, useContext } from "react";
import {
  type Appearance,
  DEFAULT_BAR_POSITION,
  DEFAULT_PAGE_WIDTH,
  DEFAULT_ICON_SIZE,
  DEFAULT_PERIOD_DEFAULT,
  DEFAULT_PERIOD_SHORTCUTS,
  DEFAULT_WEEK_START,
  DEFAULT_ICON_STYLE,
  DEFAULT_ICON_PALETTE,
  DEFAULT_WIZARD_LAYOUT,
  type CompanyDefaultKey,
  type CompanyDefaults,
} from "./icon-settings";
import { DEFAULT_TEXT_SETTINGS } from "./text-settings";
import { DEFAULT_SELECTION } from "./tokens";

export type AppearanceValue = Appearance & { set: <K extends keyof Appearance>(key: K, value: Appearance[K]) => void };

export const AppearanceContext = createContext<AppearanceValue>({
  ...DEFAULT_TEXT_SETTINGS,
  iconStyle: DEFAULT_ICON_STYLE,
  iconPalette: DEFAULT_ICON_PALETTE,
  overviewVeil: "clear",
  iconSize: DEFAULT_ICON_SIZE,
  wizardLayout: DEFAULT_WIZARD_LAYOUT,
  barPosition: DEFAULT_BAR_POSITION,
  pageWidth: DEFAULT_PAGE_WIDTH,
  selection: DEFAULT_SELECTION,
  periodShortcuts: DEFAULT_PERIOD_SHORTCUTS,
  periodDefault: DEFAULT_PERIOD_DEFAULT,
  weekStart: DEFAULT_WEEK_START,
  set: () => {},
});

export function useAppearance() {
  return useContext(AppearanceContext);
}

/**
 * Choix par défaut de l'entreprise (clic droit sur une carte de choix, décision du 07/12/2026) :
 * `set(key, value)` en fait le choix par défaut, `set(key, null)` revient à la valeur d'origine.
 * Réservé à l'administrateur ; la base revérifie le droit.
 */
export type CompanyDefaultsValue = {
  defaults: CompanyDefaults;
  set: (key: CompanyDefaultKey, value: string | null) => Promise<boolean>;
};
export const CompanyDefaultsContext = createContext<CompanyDefaultsValue>({ defaults: {}, set: async () => false });
export function useCompanyDefaults() {
  return useContext(CompanyDefaultsContext);
}
