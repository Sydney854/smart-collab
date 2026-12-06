"use client";

import type { SettingsPage } from "../SettingsScreen";

/**
 * Demande d'ouverture d'une rubrique de Paramètres (décision du 05/12/2026 : tout s'ouvre dans la fenêtre de Paramètres).
 * Une adresse directe (?ecran=audit), la recherche ou une action rapide déposent ici la rubrique voulue ; l'écran
 * Paramètres, ouvert ou mis au premier plan, la prend et l'affiche.
 */
let pending: SettingsPage | null = null;
let mounted = 0;
const listeners = new Set<() => void>();

export function requestSettingsPage(page: SettingsPage) {
  pending = page;
  for (const l of listeners) l();
}

/** Rubrique demandée ou affichée, gardée tant que la fenêtre Paramètres est affichée (elle peut être recréée, ex. passage en plein écran sur téléphone) */
export const pendingSettingsPage = () => pending;

/**
 * Rubrique réellement affichée (choix de la personne, demande servie ou refusée par « Retour ») : c'est elle qu'on
 * retrouve si la fenêtre est recréée, sans prévenir personne.
 */
export function rememberSettingsPage(page: SettingsPage | null) {
  pending = page;
  writeRubrique(page);
}

/**
 * L'adresse suit la rubrique (décision A3 du 06/12/2026) : ?ecran=settings&rubrique=audit, pour recharger la page ou
 * partager le lien sans la perdre. Rouvrir Paramètres par le menu ramène toujours aux tuiles (décision P2).
 */
const RUBRIQUES: SettingsPage[] = ["personalization", "people", "roles", "audit"];
export function writeRubrique(page: SettingsPage | null) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (url.searchParams.get("ecran") !== "settings") return;
  if (page) url.searchParams.set("rubrique", page);
  else url.searchParams.delete("rubrique");
  window.history.replaceState(window.history.state, "", url);
}

/** Rubrique lue dans l'adresse, une seule fois, au chargement de la page */
let urlRead = false;
export function rubriqueFromUrl(): SettingsPage | null {
  if (urlRead || typeof window === "undefined") return null;
  urlRead = true;
  const params = new URLSearchParams(window.location.search);
  const r = params.get("rubrique");
  return params.get("ecran") === "settings" && RUBRIQUES.includes(r as SettingsPage) ? (r as SettingsPage) : null;
}

/** Écoute les demandes tant que l'écran Paramètres est affiché ; renvoie la fonction pour arrêter */
export function onSettingsRequest(listener: () => void) {
  listeners.add(listener);
  mounted += 1;
  return () => {
    listeners.delete(listener);
    mounted -= 1;
    // Fenêtre vraiment fermée (pas seulement recréée dans le même affichage) : la demande est oubliée
    queueMicrotask(() => {
      if (mounted === 0) pending = null;
    });
  };
}
