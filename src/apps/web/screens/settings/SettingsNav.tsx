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

/** Rubrique demandée, gardée tant que la fenêtre Paramètres est affichée (elle peut être recréée, ex. passage en plein écran sur téléphone) */
export const pendingSettingsPage = () => pending;

/** La personne a choisi elle-même (tuile ou fil d'Ariane) : la demande est servie */
export function clearSettingsRequest() {
  pending = null;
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
