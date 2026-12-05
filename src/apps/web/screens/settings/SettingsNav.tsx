"use client";

import { createContext, useContext } from "react";

/**
 * Paramètres est un menu : une tuile ouvre sa rubrique dans la même fenêtre, en continuité (décision du 05/12/2026).
 * Les écrans ouverts ainsi lisent ce contexte pour savoir qu'ils sont « dans » Paramètres (le fil d'Ariane est affiché
 * par Paramètres) ; ouverts seuls (ancien lien), ils n'en ont pas.
 */
export const SettingsNavContext = createContext<{ back: () => void } | null>(null);
export const useSettingsNav = () => useContext(SettingsNavContext);
