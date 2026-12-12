"use client";

import { useCallback, useSyncExternalStore } from "react";
import { CATALOG_PRESENTATION_KEY, type CatalogPresentation, DEFAULT_CATALOG_PRESENTATION, parseCatalogPresentation } from "../lib/products";

/**
 * Présentation du catalogue choisie par l'entreprise (décision du 12/12/2026).
 * Pour l'instant gardée dans le navigateur (liste fermée, toute autre valeur ignorée) ;
 * elle passera dans les réglages de l'entreprise, puis au Studio → Apparence (lot 6).
 */
const EVENT = "sc-catalog-presentation";

function read(): CatalogPresentation {
  try {
    return parseCatalogPresentation(window.localStorage.getItem(CATALOG_PRESENTATION_KEY));
  } catch {
    return DEFAULT_CATALOG_PRESENTATION;
  }
}
function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function useCatalogPresentation(): [CatalogPresentation, (p: CatalogPresentation) => void, () => void] {
  const value = useSyncExternalStore(subscribe, read, () => DEFAULT_CATALOG_PRESENTATION);
  const set = useCallback((p: CatalogPresentation) => {
    try {
      if (p === DEFAULT_CATALOG_PRESENTATION) window.localStorage.removeItem(CATALOG_PRESENTATION_KEY);
      else window.localStorage.setItem(CATALOG_PRESENTATION_KEY, parseCatalogPresentation(p));
    } catch {
      /* navigateur sans stockage : le choix vaut pour la page ouverte seulement */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  const reset = useCallback(() => set(DEFAULT_CATALOG_PRESENTATION), [set]);
  return [value, set, reset];
}
