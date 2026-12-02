/**
 * Dispositions des fenêtres (Mosaïque, ordinateur), validées le 02/12/2026 (maquette etape6-dispositions-fenetres) :
 *  Diviser (moitié gauche / droite), Partiel (deux tiers / un tiers), Plein écran,
 *  Superposer (une fenêtre en plein écran, l'autre petite en bas à droite, par-dessus), Quart d'écran (2 × 2).
 * Après Diviser ou Partiel, l'autre côté propose « Choisissez une fenêtre pour ce côté ». Fonctions pures, testées.
 */
import type { Rect } from "./state";

export const LAYOUTS = ["split", "part", "full", "float", "quarter"] as const;
export type LayoutKind = (typeof LAYOUTS)[number];
/** Côté : « L » gauche, « R » droite ; pour le quart : 0 haut-gauche, 1 haut-droite, 2 bas-gauche, 3 bas-droite */
export type LayoutSide = "L" | "R" | 0 | 1 | 2 | 3;

type Share = { x: number; y: number; w: number; h: number };
/** Petite fenêtre superposée, en bas à droite (commentaire du 02/12) */
export const FLOAT_SHARE: Share = { x: 0.6, y: 0.56, w: 0.38, h: 0.42 };

const toPx = (s: Share, desk: { w: number; h: number }): Rect => ({
  x: Math.round(s.x * desk.w),
  y: Math.round(s.y * desk.h),
  w: Math.round(s.w * desk.w),
  h: Math.round(s.h * desk.h),
});

/**
 * Place de la fenêtre choisie, et place laissée aux autres :
 *  - `other` : l'autre côté à remplir (Diviser, Partiel) ;
 *  - `behind` : Superposer, une fenêtre passe en plein écran derrière.
 */
export function layoutPlan(
  kind: LayoutKind,
  side: LayoutSide | undefined,
  desk: { w: number; h: number },
): { rect: Rect | null; maximize: boolean; other?: Rect; behind?: boolean } {
  switch (kind) {
    case "full":
      return { rect: null, maximize: true };
    case "split": {
      const right = side === "R";
      return {
        rect: toPx({ x: right ? 0.5 : 0, y: 0, w: 0.5, h: 1 }, desk),
        maximize: false,
        other: toPx({ x: right ? 0 : 0.5, y: 0, w: 0.5, h: 1 }, desk),
      };
    }
    case "part": {
      const right = side === "R";
      return {
        rect: toPx({ x: right ? 1 / 3 : 0, y: 0, w: 2 / 3, h: 1 }, desk),
        maximize: false,
        other: toPx({ x: right ? 0 : 2 / 3, y: 0, w: 1 / 3, h: 1 }, desk),
      };
    }
    case "float":
      return { rect: toPx(FLOAT_SHARE, desk), maximize: false, behind: true };
    case "quarter": {
      const q = typeof side === "number" ? side : 0;
      return { rect: toPx({ x: (q % 2) * 0.5, y: Math.floor(q / 2) * 0.5, w: 0.5, h: 0.5 }, desk), maximize: false };
    }
  }
}

/**
 * Disposition intelligente (02/12/2026), selon le nombre de fenêtres visibles, la plus récente d'abord :
 * 1 grande au centre · 2 côte à côte · 3 = une à gauche + deux à droite · 4 en carré · 5–6 en 3 colonnes × 2 rangées.
 */
export function arrangeRects(n: number, desk: { w: number; h: number }): Rect[] {
  const cells: Share[] =
    n <= 1
      ? [{ x: 0.1, y: 0.04, w: 0.8, h: 0.92 }]
      : n === 2
        ? [{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 1 }]
        : n === 3
          ? [{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 0.5 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }]
          : n === 4
            ? [0, 1, 2, 3].map((q) => ({ x: (q % 2) * 0.5, y: Math.floor(q / 2) * 0.5, w: 0.5, h: 0.5 }))
            : [0, 1, 2, 3, 4, 5].map((q) => ({ x: (q % 3) / 3, y: Math.floor(q / 3) * 0.5, w: 1 / 3, h: 0.5 }));
  return cells.slice(0, Math.max(n, 1)).map((c) => toPx(c, desk));
}
