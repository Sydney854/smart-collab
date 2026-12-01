import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MODULE_ICONS, type ModuleIconDef } from "../src/components/ModuleIcon";
import { ICON_OK, ICON_PALETTES, MODULE_PALETTE } from "../src/tokens";

/**
 * Garde-fou (ICONES_MODULES.md § 7) : les dessins de l'application sont EXACTEMENT ceux validés le 01/12/2026
 * dans 05_UI_UX/references/icones-modules-valides.json — même géométrie, mêmes rôles, mêmes couleurs, même superposition.
 */
type Ref = {
  couleurs: Record<string, string>;
  palettes: Record<string, { nom: string; couleurs: Record<string, string> }>;
  roles: Record<string, string>;
  icones: { id: string; nom: string; couleur_module: string; trio: string[]; formes: { balise: string; role: string; attributs: Record<string, unknown> }[] }[];
};
const ref: Ref = JSON.parse(readFileSync(resolve(__dirname, "../../../../05_UI_UX/references/icones-modules-valides.json"), "utf8"));
const KEY: Record<string, string> = { dash: "dashboard", purchase: "purchases", hr: "hr-employees", attendance: "hr-attendance", payroll: "hr-payroll", inventory: "stock" };
const icons = MODULE_ICONS as Record<string, ModuleIconDef>;

/** Forme du fichier → forme de l'application (fill:none = trait, superposition = blend) */
function expected(attrs: Record<string, unknown>) {
  const { fill, "stroke-width": sw, "stroke-linecap": _c, "stroke-linejoin": _j, superposition, ...rest } = attrs;
  return { ...rest, ...(fill === "none" ? { stroke: "line", strokeWidth: sw } : {}), ...(superposition ? { blend: true } : {}) };
}

describe("icônes des modules = dessins validés le 01/12/2026", () => {
  it("les 23 icônes du fichier sont dans l'application, forme par forme", () => {
    expect(ref.icones).toHaveLength(23);
    for (const ic of ref.icones) {
      const def = icons[KEY[ic.id] ?? ic.id];
      expect(def, ic.nom).toBeDefined();
      expect(def.color, ic.nom).toBe(ic.couleur_module);
      expect(def.trio, ic.nom).toEqual(ic.trio);
      expect(def.shapes.map(([tag, attrs, role]) => [tag, attrs, role]), ic.nom).toEqual(ic.formes.map((f) => [f.balise, expected(f.attributs), f.role]));
    }
  });

  it("dans l'autre sens : toute icône de l'application est dans le fichier (sauf la page de démonstration)", () => {
    const fromFile = new Set(ref.icones.map((ic) => KEY[ic.id] ?? ic.id));
    for (const key of Object.keys(icons)) if (key !== "components") expect(fromFile.has(key), key).toBe(true);
  });

  it("les couleurs de la palette et le vert de validation sont ceux du fichier", () => {
    for (const [name, hex] of Object.entries(ref.couleurs)) expect(MODULE_PALETTE[name as keyof typeof MODULE_PALETTE], name).toBe(hex.toLowerCase());
    expect(ref.roles.ok).toContain(ICON_OK.toUpperCase());
  });

  it("les palettes de marque sont celles du fichier", () => {
    expect(Object.keys(ICON_PALETTES)).toEqual(Object.keys(ref.palettes));
    for (const [id, p] of Object.entries(ref.palettes))
      expect(ICON_PALETTES[id as keyof typeof ICON_PALETTES], id).toEqual(Object.fromEntries(Object.entries(p.couleurs).map(([k, v]) => [k, v.toLowerCase()])));
  });
});
