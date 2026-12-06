"use client";

import { createContext, useContext } from "react";
import {
  type Appearance,
  DEFAULT_BAR_POSITION,
  DEFAULT_ICON_SIZE,
  DEFAULT_PERIOD_DEFAULT,
  DEFAULT_PERIOD_SHORTCUTS,
  DEFAULT_WEEK_START,
  DEFAULT_ICON_STYLE,
  DEFAULT_ICON_PALETTE,
  DEFAULT_WIZARD_LAYOUT,
} from "./icon-settings";
import { DEFAULT_TEXT_SETTINGS } from "./text-settings";

export type AppearanceValue = Appearance & { set: <K extends keyof Appearance>(key: K, value: Appearance[K]) => void };

export const AppearanceContext = createContext<AppearanceValue>({
  ...DEFAULT_TEXT_SETTINGS,
  iconStyle: DEFAULT_ICON_STYLE,
  iconPalette: DEFAULT_ICON_PALETTE,
  overviewVeil: "clear",
  iconSize: DEFAULT_ICON_SIZE,
  wizardLayout: DEFAULT_WIZARD_LAYOUT,
  barPosition: DEFAULT_BAR_POSITION,
  periodShortcuts: DEFAULT_PERIOD_SHORTCUTS,
  periodDefault: DEFAULT_PERIOD_DEFAULT,
  weekStart: DEFAULT_WEEK_START,
  set: () => {},
});

export function useAppearance() {
  return useContext(AppearanceContext);
}
