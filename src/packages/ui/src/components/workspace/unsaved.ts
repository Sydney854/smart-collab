"use client";

import { createContext, useContext, useEffect, useId } from "react";

/**
 * Modifications non enregistrées (décision du 05/12/2026, E3) : un écran signale qu'il a des changements en cours ;
 * fermer sa fenêtre (bouton, Alt + F, barre des écrans) demande alors confirmation, et quitter ou recharger la page
 * déclenche l'avertissement du navigateur. Vaut pour toutes les rubriques de Paramètres qui ont un bouton Enregistrer.
 */

/** Clé de l'écran affiché (fournie par l'AppShell autour de chaque écran) */
export const ScreenKeyContext = createContext<string | null>(null);
export function useScreenKey() {
  return useContext(ScreenKeyContext);
}

// Changements en cours : identifiant du composant → écran qui le contient
const pending = new Map<string, string>();

/** Vrai si l'écran donné (ou n'importe quel écran, sans argument) a des modifications non enregistrées */
export function hasUnsaved(screen?: string) {
  for (const s of pending.values()) if (screen === undefined || s === screen) return true;
  return false;
}

/** À appeler dans un formulaire : `useUnsavedChanges(dirty)` tant que des changements ne sont pas enregistrés */
export function useUnsavedChanges(dirty: boolean) {
  const screen = useScreenKey() ?? "";
  const id = useId();
  useEffect(() => {
    if (!dirty) return;
    pending.set(id, screen);
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      pending.delete(id);
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty, id, screen]);
}
