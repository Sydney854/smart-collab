"use client";

import { useCallback, useContext, useSyncExternalStore } from "react";
import { StorageScopeContext } from "../components/SearchDialog";
import {
  DEFAULT_PRODUCT_CREATION,
  DEFAULT_PRODUCT_SHEET,
  PRODUCT_CREATION_KEY,
  PRODUCT_CREATIONS,
  PRODUCT_SHEET_KEY,
  PRODUCT_SHEETS,
  parseChoice,
  type ProductCreationKind,
  type ProductSheetKind,
} from "../lib/products";

/**
 * Réglages d'affichage des produits choisis par l'administrateur (Paramètres → Personnalisation,
 * décision du 8e tour) : fiche produit et écran de création.
 * Pour l'instant gardés dans le navigateur (liste fermée, toute autre valeur ignorée) ;
 * ils passeront dans les réglages de l'entreprise (Supabase) au branchement.
 */
const EVENT = "sc-product-display";

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function useChoice<T extends string>(base: string, list: readonly T[], fallback: T): [T, (v: T) => void, () => void] {
  /** Une clé par compte (démonstration ou entreprise) : le choix d'un compte ne s'applique pas au suivant */
  const key = `${base}:${useContext(StorageScopeContext)}`;
  const read = () => {
    try {
      return parseChoice(list, fallback, window.localStorage.getItem(key));
    } catch {
      return fallback;
    }
  };
  const value = useSyncExternalStore(subscribe, read, () => fallback);
  const set = useCallback(
    (v: T) => {
      try {
        if (v === fallback) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, parseChoice(list, fallback, v));
      } catch {
        /* navigateur sans stockage : le choix vaut pour la page ouverte seulement */
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [key, list, fallback],
  );
  const reset = useCallback(() => set(fallback), [set, fallback]);
  return [value, set, reset];
}

/** Fiche produit : « page » (DreamsERP, 7 rubriques) ou « visual » (par défaut) */
export const useProductSheet = () => useChoice<ProductSheetKind>(PRODUCT_SHEET_KEY, PRODUCT_SHEETS, DEFAULT_PRODUCT_SHEET);
/** Création : « wizard » (assistant), « short » (écran court) ou « page » (page complète, par défaut) */
export const useProductCreation = () => useChoice<ProductCreationKind>(PRODUCT_CREATION_KEY, PRODUCT_CREATIONS, DEFAULT_PRODUCT_CREATION);
