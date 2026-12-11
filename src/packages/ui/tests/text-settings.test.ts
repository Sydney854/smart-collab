import { describe, expect, it } from "vitest";
import { readAppearance } from "../src/icon-settings";
import { CONTRASTS, contrastColors, contrastCss, fitContrast, textAttributes, textScale } from "../src/text-settings";
import { contrastRatio, resolveColors } from "../src/tokens";

describe("Texte (Paramètres → Personnalisation → Texte)", () => {
  it("les tailles suivent la proportion du texte courant (Normale = 14 px)", () => {
    expect(textScale("m")).toBe(1);
    expect(textScale("xxl") * 14).toBeCloseTo(20, 2);
    expect(textScale("s") * 14).toBeCloseTo(13, 2);
  });

  it("une valeur inconnue dans les cookies revient aux réglages par défaut", () => {
    const a = readAppearance((n) => ({ "sc-text-size": "geant", "sc-text-font": "comic", "sc-contrast": "toString", "sc-contrast-auto": "x" })[n]);
    expect([a.textSize, a.font, a.contrast, a.contrastAuto, a.textWeight]).toEqual(["m", "inter", "std", "on", "normal"]);
    expect(textAttributes(a)["data-font"]).toBe("inter");
  });

  it("l'ajustement automatique fonce une couleur trop pâle juste assez", () => {
    const fitted = fitContrast("#c08d2e", "#ffffff", 7);
    expect(contrastRatio(fitted, "#ffffff")).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(fitted, "#ffffff")).toBeLessThan(8);
    expect(fitContrast("#000000", "#ffffff", 4.5)).toBe("#000000");
    // Fond sombre : la couleur est éclaircie
    expect(contrastRatio(fitContrast("#2f5bd3", "#131c2e", 7), "#131c2e")).toBeGreaterThanOrEqual(7);
  });

  it("Renforcé et Maximal : toutes les couleurs de texte atteignent le minimum, en clair et en sombre", () => {
    for (const level of ["hi", "max"] as const) {
      for (const mode of ["light", "dark"] as const) {
        const base = resolveColors(mode, "gold");
        const c: Record<string, string> = { ...base, "accent-text": base["accent-strong"], ...contrastColors(mode, "gold", level, true) };
        for (const token of ["ink", "muted", "ink-2", "accent-text", "green-strong", "amber-strong", "red"]) {
          expect(contrastRatio(c[token], c.card), `${level} ${mode} ${token}`).toBeGreaterThanOrEqual(CONTRASTS[level]);
        }
      }
    }
  });

  it("Standard : l'or des liens garde sa teinte d'origine (décision A5), rien n'est injecté sans ajustement", () => {
    expect(contrastColors("light", "gold", "std", true)["accent-text"]).toBeUndefined();
    expect(contrastCss("gold", "std", false)).toBe("");
  });
});

describe("Texte : niveau Standard avec ajustement automatique", () => {
  it("le texte secondaire atteint 4,5 : 1, l'or des liens reste d'origine", () => {
    for (const mode of ["light", "dark"] as const) {
      const base = resolveColors(mode, "gold");
      const c: Record<string, string> = { ...base, ...contrastColors(mode, "gold", "std", true) };
      expect(contrastRatio(c.muted, c.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.muted, c.card)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("Texte : cookie trafiqué", () => {
  it("un cookie conçu pour casser la balise de style revient aux réglages par défaut", () => {
    const evil = "std}</style><script>alert(1)</script>{";
    const a = readAppearance(() => evil);
    expect([a.textSize, a.textWeight, a.font, a.contrast]).toEqual(["m", "normal", "inter", "std"]);
    const css = contrastCss("gold", a.contrast, a.contrastAuto === "on");
    expect(css).not.toMatch(/<|script|alert/);
    expect(Object.values(textAttributes(a)).join(" ")).not.toMatch(/[<>"{}]/);
  });
});
