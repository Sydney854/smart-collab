import { describe, expect, it } from "vitest";
import { DEFAULT_EVENT_THEME, EVENT_KEYS, EVENTS, eventCss, hueGap, normalizeEventTheme } from "../src/events";
import { EVENT_ICON_COMPONENTS } from "../src/components/EventIcon";
import { contrastRatio } from "../src/tokens";

describe("Événements (couleurs et icônes de l'entreprise)", () => {
  it("38 événements, chacun avec une icône de la bibliothèque Lucide", () => {
    expect(EVENT_KEYS).toHaveLength(38);
    for (const k of EVENT_KEYS) expect(EVENT_ICON_COMPONENTS[EVENTS[k][2]], k).toBeDefined();
  });

  it("une valeur inconnue ou trafiquée revient à l'origine", () => {
    const t = normalizeEventTheme({ colors: { succes: "red", echec: "#ABCDEF", autre: "#000000" }, iconStyle: "pastille", icons: { rupture: "<script>", vente: "truck", inconnu: "truck" }, iconsLinked: "non" });
    expect(t.colors.succes).toBe(DEFAULT_EVENT_THEME.colors.succes);
    expect(t.colors.echec).toBe("#abcdef");
    expect(t.colors).not.toHaveProperty("autre");
    expect(t.iconStyle).toBe("douce");
    expect(t.icons).toEqual({ vente: "truck" });
    expect(t.iconsLinked).toBe(true);
    expect(normalizeEventTheme(null)).toEqual(DEFAULT_EVENT_THEME);
  });

  it("la feuille de style ne contient que des couleurs, et l'ajustement automatique rend chaque couleur lisible en sombre", () => {
    const css = eventCss(DEFAULT_EVENT_THEME, "std", true);
    expect(css).not.toMatch(/[<>]/);
    const dark = css.split(":root[data-theme=\"dark\"]")[1];
    const succes = /--sc-ev-succes: (#[0-9a-f]{6})/.exec(dark)?.[1] ?? "";
    expect(contrastRatio(succes, "#131c2e")).toBeGreaterThanOrEqual(4.5);
  });

  it("Succès et Échec trop proches : écart de teinte sous 45°", () => {
    expect(hueGap("#15803d", "#b91c1c")).toBeGreaterThan(45);
    expect(hueGap("#15803d", "#1f9d55")).toBeLessThan(45);
  });

  it("Journal d'audit : échec de connexion en orange, compte bloqué en rouge (décision du 04/12/2026)", () => {
    expect(EVENTS.echecco[1]).toBe("alerte");
    expect(EVENTS.bloque[1]).toBe("echec");
  });
});
