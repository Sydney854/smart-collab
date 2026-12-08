"use client";

import { useEffect, useRef } from "react";
import { useScreenKey } from "./unsaved";

/**
 * Retour en arrière dans un écran (demande du 08/12/2026) : la flèche de retour de la fenêtre agrandie revient d'abord
 * en arrière dans l'écran (rubrique de Paramètres, rubrique de Personnalisation…) ; elle ne réduit la fenêtre que
 * lorsqu'il n'y a plus d'étape en arrière.
 * Un écran déclare une étape avec `useBackStep(() => …, niveau)` : la fonction revient en arrière et renvoie vrai,
 * ou renvoie faux s'il n'y a rien à défaire. Le niveau le plus profond (nombre le plus grand) est essayé d'abord.
 */

type Step = { screen: string; level: number; run: () => boolean };
const steps = new Set<Step>();

export function useBackStep(run: () => boolean, level = 0) {
  const screen = useScreenKey() ?? "";
  const ref = useRef(run);
  useEffect(() => {
    ref.current = run;
  });
  useEffect(() => {
    const step: Step = { screen, level, run: () => ref.current() };
    steps.add(step);
    return () => {
      steps.delete(step);
    };
  }, [screen, level]);
}

/** Revient d'une étape dans l'écran donné ; faux s'il n'y avait plus rien en arrière */
export function stepBack(screen: string) {
  const list = [...steps].filter((s) => s.screen === screen).sort((a, b) => b.level - a.level);
  return list.some((s) => s.run());
}
