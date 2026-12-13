import { describe, expect, it } from "vitest";
import { companyDefault, normalizeCompanyDefaults, originDefault, DEFAULT_PERIOD_LIST, DEFAULT_PERIOD_SHORTCUTS, ICON_SIZES, ICON_STYLES, isIconSize, isIconStyle, isWizardLayout, parsePeriodShortcuts, readAppearance } from "../src/icon-settings";
import { MODULE_ICONS, type ModuleIconDef, paintFor } from "../src/components/ModuleIcon";
import { ICON_INKS, ICON_PALETTES, MODULE_PALETTE, paletteColors } from "../src/tokens";

const defs = Object.entries(MODULE_ICONS) as [string, ModuleIconDef][];
const isColor = (v?: string) => typeof v === "string" && (/^#[0-9a-f]{6}$/.test(v) || /^url\(#.+\)$/.test(v));

describe("icônes illustrées des modules", () => {
  it("chaque module a une couleur et un trio pris dans la palette", () => {
    for (const [key, def] of defs) {
      expect(MODULE_PALETTE, key).toHaveProperty(def.color);
      for (const c of def.trio) expect(MODULE_PALETTE, key).toHaveProperty(c);
      expect(def.shapes.length, key).toBeGreaterThan(2);
    }
  });

  it("un seul dessin, cinq rendus : chaque style donne une couleur à chaque forme, en clair et en sombre", () => {
    for (const [key, def] of defs)
      for (const style of ICON_STYLES)
        for (const mode of ["light", "dark"] as const)
          def.shapes.forEach(([, attrs, role], i) => {
            const line = (attrs as { stroke?: string }).stroke === "line";
            const paint = paintFor(def, role, style, mode, line, "g", []);
            const where = `${key}/${style}/${mode}/forme ${i}`;
            expect(paint, where).not.toBeNull();
            if (style === "trait") {
              expect(paint?.style?.stroke, where).toBe("var(--sc-accent-strong)");
              // Forme opaque : celle de devant cache celle de derrière (01/12/2026)
              return expect(paint?.fill, where).toBe(line ? "none" : ICON_INKS[mode].hole);
            }
            if (style === "duo" && !line) expect(paint?.fillOpacity, where).toBeUndefined();
            expect(isColor(paint?.fill === "none" ? paint?.stroke : paint?.fill), where).toBe(true);
          });
  });

  it("le bleu marine est éclairci en thème sombre (style bicolore)", () => {
    const def = MODULE_ICONS.dashboard as ModuleIconDef;
    expect(paintFor(def, "s", "bi", "dark", false, "g", [])?.fill).not.toBe(paintFor(def, "s", "bi", "light", false, "g", [])?.fill);
  });

  it("les réglages d'apparence n'acceptent que les valeurs prévues", () => {
    expect(isIconStyle("multi")).toBe(true);
    expect(isIconSize("xl")).toBe(true);
    expect(isWizardLayout("2")).toBe(true);
    for (const bad of ["3", "toString", "__proto__", "", "neon"]) {
      expect(isIconStyle(bad), bad).toBe(false);
      expect(isIconSize(bad), bad).toBe(false);
      expect(isWizardLayout(bad), bad).toBe(false);
    }
    expect(readAppearance(() => "toString")).toEqual({
      // Multicolore, Ivoire et Turquoise par défaut (décision du 10/12/2026)
      iconStyle: "multi",
      iconPalette: "ivoire",
      overviewVeil: "clear",
      iconSize: "l",
      wizardLayout: "1",
      barPosition: "bottom",
      // Largeur des écrans : marges proportionnelles par défaut (13/12/2026)
      pageWidth: "proportional",
      periodShortcuts: DEFAULT_PERIOD_SHORTCUTS,
      periodDefault: "thisMonth",
      weekStart: "monday",
      // Texte (06/12/2026)
      textSize: "m",
      textWeight: "normal",
      font: "inter",
      contrast: "std",
      contrastAuto: "on",
      // Couleur principale : turquoise par défaut (10/12/2026)
      selection: "teal",
    });
    // Pastille douce rétablie et choisie par défaut (décision T4 du 06/12/2026) ; un choix enregistré est gardé ; palettes : liste fermée
    expect(isIconStyle("pill")).toBe(true);
    expect(readAppearance((n) => ({ "sc-icon-style": "multi", "sc-icon-palette": "lagune" })[n]).iconStyle).toBe("multi");
    expect(readAppearance((n) => ({ "sc-icon-palette": "eclat" })[n]).iconPalette).toBe("eclat");
    // Palettes retirées le 02/12/2026 : retour à Smart Collab
    for (const gone of ["lagune", "marine-or", "kente"]) expect(readAppearance((n) => ({ "sc-icon-palette": gone })[n]).iconPalette).toBe("ivoire");
    expect(readAppearance((n) => ({ "sc-icon-palette": "__proto__" })[n]).iconPalette).toBe("ivoire");
    // Barre de période (30/11/2026) : valeurs inconnues ignorées ; le raccourci par défaut fait partie de la liste
    const cookies: Record<string, string> = { "sc-period-shortcuts": "today,inconnu,q1", "sc-period-default": "thisYear", "sc-week-start": "sunday" };
    const a = readAppearance((n) => cookies[n]);
    expect(a.periodShortcuts).toBe("today,q1");
    expect(a.periodDefault).toBe("today");
    expect(a.weekStart).toBe("sunday");
    expect(parsePeriodShortcuts(undefined)).toEqual([...DEFAULT_PERIOD_LIST]);
    expect(ICON_SIZES.l).toEqual([72, 52]);
  });

  it("les palettes de marque redonnent une teinte à chaque couleur, sans toucher au dessin", () => {
    for (const p of Object.keys(ICON_PALETTES) as (keyof typeof ICON_PALETTES)[]) {
      const colors = paletteColors(p);
      for (const k of Object.keys(MODULE_PALETTE)) expect(colors[k as keyof typeof colors], `${p}/${k}`).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(paletteColors("smart")).toEqual(MODULE_PALETTE);
    const def = MODULE_ICONS.reports as ModuleIconDef;
    expect(paintFor(def, "p", "multi", "light", false, "g", [], paletteColors("eclat"))?.fill).toBe(ICON_PALETTES.eclat.red);
  });
});

describe("choix par défaut de l'entreprise (clic droit, 07/12/2026)", () => {
  it("ne garde que les réglages connus avec une valeur proposée", () => {
    expect(normalizeCompanyDefaults({ iconStyle: "multi", textSize: "l", font: "<script>", autre: "x", __proto__: { iconSize: "s" } })).toEqual({ iconStyle: "multi", textSize: "l" });
    for (const bad of [null, "multi", [], 3]) expect(normalizeCompanyDefaults(bad)).toEqual({});
  });
  it("sans choix de la personne, le choix par défaut de l'entreprise s'applique ; un choix enregistré l'emporte", () => {
    const defaults = { iconStyle: "duo", textSize: "l", layoutMode: "list" };
    const a = readAppearance(() => undefined, defaults);
    expect(a.iconStyle).toBe("duo");
    expect(a.textSize).toBe("l");
    expect(a.iconSize).toBe("l");
    expect(readAppearance((n) => ({ "sc-icon-style": "grad" })[n], defaults).iconStyle).toBe("grad");
    expect(companyDefault(defaults, "layoutMode")).toBe("list");
    expect(companyDefault({}, "layoutMode")).toBe("mosaic");
    expect(originDefault("iconStyle")).toBe("multi");
    expect(originDefault("iconPalette")).toBe("ivoire");
    expect(originDefault("selection")).toBe("teal");
  });
});
