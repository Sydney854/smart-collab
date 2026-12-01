import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ModuleIcon } from "../src/components/ModuleIcon";
import { ICON_STYLES } from "../src/icon-settings";

/** Superposition à la manière d'Odoo : seulement en Multicolore et Dégradé (ICONES_MODULES.md § 7) */
describe("superposition des icônes", () => {
  it("présente en Multicolore et Dégradé, absente des autres styles", () => {
    for (const style of ICON_STYLES) {
      const html = renderToStaticMarkup(createElement(ModuleIcon, { module: "finance", iconStyle: style, mode: "light" }));
      const on = style === "multi" || style === "grad";
      expect(html.includes("mix-blend-mode:multiply"), style).toBe(on);
      expect(html.includes("isolation:isolate"), style).toBe(on);
    }
  });
});
