"use client";

import { useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import { StorageScopeContext } from "../components/SearchDialog";
import { DEFAULT_SEGMENT_COLORS, SEGMENTS, type Segment, type SegmentColor, parseSegmentColors } from "../lib/customers";

/**
 * Couleurs des étiquettes de segment client (décision du 19/12/2026) : couleurs par défaut de la maquette,
 * personnalisables par segment. Pour l'instant gardées dans le navigateur, une clé par compte (démonstration ou
 * entreprise) ; elles passeront dans les réglages de l'entreprise (Supabase) au branchement, comme les réglages Produits.
 */
const EVENT = "sc-segment-colors";
const BASE = "sc-segment-colors";

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function useSegmentColors(): {
  colors: Record<Segment, SegmentColor>;
  setColor: (s: Segment, c: SegmentColor) => void;
  reset: () => void;
  isDefault: boolean;
} {
  const key = `${BASE}:${useContext(StorageScopeContext)}`;
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const colors = useMemo(() => parseSegmentColors(raw), [raw]);
  const write = useCallback(
    (next: Record<Segment, SegmentColor>) => {
      try {
        // Seules les couleurs différentes du défaut sont gardées ; rien d'enregistré = couleurs par défaut
        const diff = Object.fromEntries(SEGMENTS.filter((s) => next[s] !== DEFAULT_SEGMENT_COLORS[s]).map((s) => [s, next[s]]));
        if (Object.keys(diff).length) window.localStorage.setItem(key, JSON.stringify(diff));
        else window.localStorage.removeItem(key);
      } catch {
        /* navigateur sans stockage : le choix vaut pour la page ouverte seulement */
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  const setColor = useCallback((s: Segment, c: SegmentColor) => write({ ...colors, [s]: c }), [colors, write]);
  const reset = useCallback(() => write({ ...DEFAULT_SEGMENT_COLORS }), [write]);
  return { colors, setColor, reset, isDefault: SEGMENTS.every((s) => colors[s] === DEFAULT_SEGMENT_COLORS[s]) };
}
