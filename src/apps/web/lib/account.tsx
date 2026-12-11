"use client";

import type { ModuleIconKey } from "@smart-collab/ui";
import { createContext, useContext } from "react";

/**
 * Personne connectée et accueil (décision B du 01/12/2026) : une entreprise qui vient de terminer l'assistant
 * voit un accueil simple (bienvenue, raccourcis, « Pas encore de données ») ; les entreprises de démonstration
 * gardent leur tableau de bord fictif.
 */
export type AccountInfo = {
  firstName: string;
  simpleHome: boolean;
  shortcuts: { key: string; label: string; moduleIcon?: ModuleIconKey }[];
};
export const AccountContext = createContext<AccountInfo>({ firstName: "", simpleHome: false, shortcuts: [] });
export const useAccount = () => useContext(AccountContext);
