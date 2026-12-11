import { describe, expect, it } from "vitest";
import { arrangeRects, layoutPlan } from "../src/components/workspace/layouts";

const desk = { w: 1200, h: 800 };

describe("disposition intelligente (02/12/2026)", () => {
  it("1 grande au centre, 2 côte à côte, 3 = une à gauche + deux à droite, 4 en carré, 6 en 3 × 2", () => {
    expect(arrangeRects(1, desk)[0]).toEqual({ x: 120, y: 32, w: 960, h: 736 });
    expect(arrangeRects(2, desk)).toEqual([{ x: 0, y: 0, w: 600, h: 800 }, { x: 600, y: 0, w: 600, h: 800 }]);
    expect(arrangeRects(3, desk).map((r) => [r.x, r.y, r.w, r.h])).toEqual([[0, 0, 600, 800], [600, 0, 600, 400], [600, 400, 600, 400]]);
    expect(arrangeRects(4, desk)).toHaveLength(4);
    const six = arrangeRects(6, desk);
    expect(six).toHaveLength(6);
    expect(six[5]).toEqual({ x: 800, y: 400, w: 400, h: 400 });
  });

  it("Superposer : petite en bas à droite, une autre en plein écran derrière ; Diviser laisse l'autre côté à choisir", () => {
    const f = layoutPlan("float", undefined, desk);
    expect(f.behind).toBe(true);
    expect(f.rect!.x).toBeGreaterThan(desk.w / 2);
    expect(f.rect!.y).toBeGreaterThan(desk.h / 2);
    expect(layoutPlan("split", "R", desk).other).toEqual({ x: 0, y: 0, w: 600, h: 800 });
  });
});

describe("image d'arrière-plan de la vue Alt + Entrée", () => {
  it("n'accepte qu'une image encodée, jamais une adresse Internet", async () => {
    const { safeBgImage } = await import("../src/icon-settings");
    expect(safeBgImage("data:image/jpeg;base64,AAAA")).toBe("data:image/jpeg;base64,AAAA");
    expect(safeBgImage("https://exemple.com/pisteur.png")).toBeNull();
    expect(safeBgImage('data:image/jpeg;base64,AA") , url(https://x')).toBeNull();
    expect(safeBgImage(null)).toBeNull();
  });
});
